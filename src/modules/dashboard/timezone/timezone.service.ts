import { prisma } from "@/config/prisma";
import { getPaginationOptions } from "@/utils/pagination";
import { buildPrismaQuery } from "@/utils/queryBuilder";

export class TimezoneService {
    async getAllTimezones(query: any) {
        const { is_limited } = query;
        const { skip, take } = getPaginationOptions(query, 10);

        const { where, orderBy } = buildPrismaQuery({
            query,
            searchFields: [
                { field: 'name' },
                { field: 'abbreviation' }
            ],
            filterFields: [
                { key: 'is_active', field: 'is_active', type: 'boolean' },
                { key: 'is_dst', field: 'is_dst', type: 'boolean' },

            ],
            sortFields: [
                { key: 'name', field: 'name' },
                { key: 'is_active', field: 'is_active' },
                { key: 'abbreviation', field: 'abbreviation' },
                { key: 'is_dst', field: 'is_dst' },
                { key: 'created_at', field: 'created_at' },
                { key: 'updated_at', field: 'updated_at' },
            ],
            defaultSort: { key: 'created_at', sortOrder: 'desc' },
            modelWhereType: prisma.timezone,
        });

        const selectFields = is_limited
            ? {
                id: true,
                name: true,
                abbreviation: true,
            }
            : {
                id: true,
                name: true,
                abbreviation: true,
                is_dst: true,
                is_active: true,
                created_at: true,
                updated_at: true,
            };

        const [timezones, total] = await Promise.all([
            prisma.timezone.findMany({
                skip,
                take,
                where,
                orderBy,
                select: selectFields,
            }),
            prisma.timezone.count({ where }),
        ]);


        return { timezones, total };
    }
}