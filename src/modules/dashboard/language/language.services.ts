import { prisma } from "@/config/prisma";
import { getPaginationOptions } from "@/utils/pagination";
import { buildPrismaQuery } from "@/utils/queryBuilder";

export class LanguageService {

    async getLanguages(query: any) {
        const { skip, take } = getPaginationOptions(query, 10);

        const { where, orderBy } = buildPrismaQuery({
            query,
            searchFields: [{ field: 'name' }, { field: 'name' }, { field: 'name' }],
            filterFields: [
                { key: 'is_active', field: 'is_active', type: 'boolean' },
                { key: 'is_translated', field: 'is_translated', type: 'boolean' },
                { key: 'created_at_min', field: 'created_at', type: 'date' },
                { key: 'created_at_max', field: 'created_at', type: 'date' },
            ],
            sortFields: [
                { key: 'created_at', field: 'created_at' },
                { key: 'updated_at', field: 'updated_at' },
                { key: 'name', field: 'name' },
                { key: 'code', field: 'code' },
                { key: 'is_active', field: 'is_active' },
            ],
            defaultSort: { key: 'created_at', sortOrder: 'desc' },
            modelWhereType: prisma.languages,
        });

        const isLimited = query.is_limited === 'true' || query.is_limited === true;
        const selectFields = isLimited
            ? {
                id: true,
                name: true,
                code: true,
            }
            : undefined;

        const [languages, total] = await Promise.all([
            prisma.languages.findMany({
                skip,
                take,
                where,
                orderBy,
                select: selectFields,
            }),
            prisma.languages.count({ where }),
        ]);

        return { languages, total };
    }
}

