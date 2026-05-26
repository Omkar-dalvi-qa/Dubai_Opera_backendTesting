// --- TYPES ---
type SearchField = {
    model?: string;
    field: string;
};

type FilterField = {
    key: string;
    model?: string;
    field: string;
    type?: "string" | "number" | "boolean" | "date" | "enum";
};

type SortField = {
    key: string;
    field: string;
    model?: string;
};

interface QueryOptions<T> {
    query: any;
    searchFields?: SearchField[];
    filterFields?: FilterField[];
    sortFields?: SortField[];
    defaultSort?: { key: string; sortOrder: "asc" | "desc" };
    modelWhereType: T;
}

// --- HELPERS ---
function buildNestedObject(path: string, field: string, value: any): Record<string, any> {
    const parts = path.split(".");
    let obj: Record<string, any> = { [field]: value };
    for (let i = parts.length - 1; i >= 0; i--) {
        obj = { [parts[i] as string]: obj };
    }
    return obj;
}

function deepMerge(target: Record<string, any>, source: Record<string, any>): Record<string, any> {
    for (const key of Object.keys(source)) {
        const srcVal = source[key];
        const tgtVal = target[key];

        if (isPlainObject(srcVal) && isPlainObject(tgtVal)) {
            target[key] = deepMerge({ ...tgtVal }, srcVal);
        } else {
            target[key] = srcVal;
        }
    }
    return target;
}

function isPlainObject(v: any): v is Record<string, any> {
    return v !== null && typeof v === "object" && !Array.isArray(v);
}

function parseSortString(sortString: string | null) {
    if (!sortString) return [];
    return sortString.split(",").map((item) => {
        const [key, order] = item.split(":").map((s) => s.trim());
        return { key, order: order === "desc" ? "desc" : "asc" };
    });
}

function isNullString(v: any) {
    return typeof v === "string" && v.trim().toLowerCase() === "null";
}

/**
 * Case-insensitive substring match for search filters.
 * `mode: 'insensitive'` is PostgreSQL-only; this project uses MySQL, which applies
 * case-insensitivity via column collation for `contains` / LIKE.
 */
function buildContainsFilter(query: string): { contains: string } {
    return { contains: query };
}

// --- MAIN ---
export const buildPrismaQuery = <T>({
    query,
    searchFields = [],
    filterFields = [],
    sortFields = [],
    defaultSort,
}: QueryOptions<T>) => {

    // ------------------------
    // SEARCH
    // ------------------------
    let searchCondition: any[] = [];
    if (query?.search && searchFields.length > 0) {
        const q = String(query.search).trim();
        if (q.length > 0) {
            searchCondition = searchFields.map((f) => {
                const value = buildContainsFilter(q);
                return f.model
                    ? buildNestedObject(f.model, f.field, value)
                    : { [f.field]: value };
            });
        }
    }

    // ------------------------
    // FILTERS (IN + RANGE + EXACT + NULL)
    // ------------------------
    let filterCondition: Record<string, any> = {};

    for (const filter of filterFields) {
        const raw = query?.[filter.key];

        // skip absent / empty
        if (raw === undefined || raw === "" || raw === null) continue;

        // If user passed explicit "null" string, treat it as real null
        if (isNullString(raw)) {
            // set null directly on the field (or nested)
            const value: any = null;
            if (filter.model) {
                const nested = buildNestedObject(filter.model, filter.field, value);
                filterCondition = deepMerge(filterCondition, nested);
            } else {
                filterCondition[filter.field] = value;
            }
            continue;
        }

        // 1) IN SUPPORT (comma-separated values)
        if (typeof raw === "string" && raw.includes(",")) {
            const arr = raw.split(",").map((v) => v.trim()).filter((v) => v.length > 0);
            const parsedArr = arr.map((v) => {
                if (isNullString(v)) return null;
                if (filter.type === "number") return Number(v);
                if (filter.type === "boolean") {
                    if (v === "1" || v === "0") return v === "1";
                    return String(v).toLowerCase() === "true";
                }
                if (filter.type === "date") return new Date(v);
                return v;
            });

            const value = { in: parsedArr };
            if (filter.model) {
                const nested = buildNestedObject(filter.model, filter.field, value);
                filterCondition = deepMerge(filterCondition, nested);
            } else {
                filterCondition[filter.field] = value;
            }
            continue;
        }

        // 2) RANGE SUPPORT (_min / _max)
        if (filter.key.endsWith("_min") || filter.key.endsWith("_max")) {
            const actualField = filter.field;
            const isMin = filter.key.endsWith("_min");

            let val: any = raw;
            if (filter.type === "number") val = Number(raw);
            else if (filter.type === "boolean") {
                if (typeof raw === "boolean") val = raw;
                else if (raw === "1" || raw === "0") val = raw === "1";
                else val = String(raw).toLowerCase() === "true";
            } else if (filter.type === "date") val = new Date(raw);

            const rangeObj = isMin ? { gte: val } : { lte: val };

            if (filter.model) {
                const nested = buildNestedObject(filter.model, actualField, rangeObj);
                filterCondition = deepMerge(filterCondition, nested);
            } else {
                filterCondition[actualField] = {
                    ...(filterCondition[actualField] || {}),
                    ...rangeObj,
                };
            }
            continue;
        }

        // 3) EXACT VALUE FILTER (including typed conversion)
        let parsedVal: any = raw;
        if (filter.type === "number") parsedVal = Number(raw);
        if (filter.type === "boolean") {
            if (typeof raw === "boolean") parsedVal = raw;
            else if (raw === "1" || raw === "0") parsedVal = raw === "1";
            else parsedVal = String(raw).toLowerCase() === "true";
        }
        if (filter.type === "date") parsedVal = new Date(raw);

        if (filter.model) {
            const nested = buildNestedObject(filter.model, filter.field, parsedVal);
            filterCondition = deepMerge(filterCondition, nested);
        } else {
            filterCondition[filter.field] = parsedVal;
        }
    }

    // ------------------------
    // SORT
    // ------------------------
    let orderBy: any[] = [];
    const sortString: string | null = query?.sort ?? null;
    let sortItems = parseSortString(sortString);

    if (sortItems.length === 0 && defaultSort) {
        sortItems = [{ key: defaultSort.key, order: defaultSort.sortOrder }];
    }

    for (const item of sortItems) {
        const sortConfig = sortFields.find((sf) => sf.key === item.key);
        if (!sortConfig) continue;

        if (sortConfig.model) {
            orderBy.push(buildNestedObject(sortConfig.model, sortConfig.field, item.order));
        } else {
            orderBy.push({ [sortConfig.field]: item.order });
        }
    }

    if (orderBy.length === 0) {
        orderBy = [{ created_at: "desc" }];
    }

    // ------------------------
    // COMBINE WHERE
    // ------------------------
    const AND: any[] = [];

    AND.push({ is_deleted: false });

    if (Object.keys(filterCondition).length > 0) AND.push(filterCondition);
    if (searchCondition.length > 0) AND.push({ OR: searchCondition });

    const where: any = AND.length > 0 ? { AND } : {};

    return { where, orderBy };
};
