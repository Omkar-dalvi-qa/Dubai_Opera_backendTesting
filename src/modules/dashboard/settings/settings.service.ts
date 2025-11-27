import { prisma } from "@/config/prisma";
import { AuthenticatedRequest } from "@/middleware/authmiddleware";


export class SettingsService {
    async getSettings() {
        const settings = await prisma.organization.findFirst({
            select: {
                id: true,
                name: true,
                code: true,
                registration_number: true,
                description: true,
                currency_id: true,
                timezone_id: true,
                is_active: true,
                logo_url: true,
                phone_primary: true,
                email_primary: true,
                address_line1: true,
                city_id: true,
                country_id: true,
                created_at: true,
                updated_at: true,
                smtp_host: true,
                smtp_port: true,
                smtp_username: true,
                smtp_password: true,
                smtp_from_email: true,
                smtp_from_name: true,
                organizationTaxTypes: true,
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
                }
            } else if (value !== undefined) {
                data[key] = value;
            }
        });

        if (file) {
            data["logo_url"] = `/uploads/images/${file.filename}`;
        }

        // Handle tax type mapping updates only if tax_type_ids is explicitly provided
        if (tax_type_ids !== undefined) {
            // Soft delete all existing tax type mappings for this organization
            await prisma.organization_tax_type.updateMany({
                where: {
                    organization_id: id,
                    is_deleted: false,
                },
                data: {
                    is_deleted: true,
                    is_active: false,
                },
            });

            // Create new mappings for the provided tax type IDs (if any)
            if (tax_type_ids.length > 0) {
                const taxTypeMappings = tax_type_ids.map((tax_type_id) => ({
                    organization_id: id,
                    tax_type_id,
                    is_active: true,
                    is_deleted: false,
                }));

                await prisma.organization_tax_type.createMany({
                    data: taxTypeMappings,
                });
            }
        }

        return prisma.organization.update({
            where: { id },
            data,
        });
    }

}