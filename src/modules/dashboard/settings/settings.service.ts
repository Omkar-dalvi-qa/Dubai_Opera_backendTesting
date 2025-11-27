import { prisma } from "@/config/prisma";
import { AuthenticatedRequest } from "@/middleware/authmiddleware";


export class SettingsService {
    async getSettings() {
        const settings = await prisma.organization.findFirst({
            include: {
                organizationTaxTypes: {
                    where: {
                        is_deleted: false,
                    },
                },
            }
        });
        return settings;
    }

    async updateSettings(req: AuthenticatedRequest) {

        const id = req.user.data_scope.organization;
        const payload = req.body;
        const file = req.file;


        const existing = await prisma.organization.findUnique({
            where: { id }
        });

        if (!existing) {
            throw new Error("Organization not found");
        }

        const data: Record<string, any> = {};
        let tax_type_ids: string[] | undefined;

        Object.entries(payload).forEach(([key, value]) => {
            if (key === 'tax_type_ids') {
                if (Array.isArray(value)) {
                    tax_type_ids = value;
                    console.log('📊 Tax type IDs received:', tax_type_ids);
                }
            } else if (value !== undefined) {
                data[key] = value;
            }
        });

        if (file) {
            data["logo_url"] = `/uploads/images/${file.filename}`;

            console.log("tax_type_ids:", tax_type_ids);

        }

        if (tax_type_ids !== undefined) {
            console.log('Processing tax type mappings for', tax_type_ids.length, 'items');

            const deletedCount = await prisma.organization_tax_type.updateMany({
                where: {
                    organization_id: id,
                    is_deleted: false,
                },
                data: {
                    is_deleted: true,
                    is_active: false,
                },
            });
            console.log('Soft deleted', deletedCount.count, 'existing mappings');

            if (tax_type_ids.length > 0) {
                const taxTypeMappings = tax_type_ids.map((tax_type_id) => ({
                    organization_id: id,
                    tax_type_id,
                    is_active: true,
                    is_deleted: false,
                }));

                console.log('Creating', taxTypeMappings.length, 'new mappings:', taxTypeMappings);

                const created = await prisma.organization_tax_type.createMany({
                    data: taxTypeMappings,
                });
                console.log('✅ Created', created.count, 'new tax type mappings');
            }
        }

        return prisma.organization.update({
            where: { id },
            data,
            include: {
                organizationTaxTypes: {
                    where: {
                        is_deleted: false,
                    },
                },
            }
        });
    }

}