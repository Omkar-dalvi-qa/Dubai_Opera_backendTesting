import { prisma } from "@/config/prisma";
import { AuthenticatedRequest } from "@/middleware/authmiddleware";
import { Request } from "express";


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

        Object.entries(payload).forEach(([key, value]) => {
            if (value !== undefined) {
                data[key] = value;
            }
        });

        if (file) {
            data["logo_url"] = `/uploads/images/${file.filename}`;
        }

        return prisma.organization.update({
            where: { id },
            data,
        });
    }

}