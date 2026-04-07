import { prisma } from "@/config/prisma";
import { AuthenticatedRequest } from "@/middleware/authmiddleware";

/** Only scalar fields on `organization` that clients may update via settings (avoids passing `id`, relations, etc.). */
const ORGANIZATION_SETTINGS_DATA_KEYS = new Set<string>([
  "name",
  "description",
  "logo_url",
  "logo_url_light",
  "logo_url_dark",
  "code",
  "registration_number",
  "date_format",
  "phone_primary",
  "phone_country_code",
  "email_primary",
  "currency_id",
  "timezone_id",
  "country_id",
  "city_id",
  "address_line1",
  "smtp_host",
  "smtp_port",
  "smtp_username",
  "smtp_password",
  "smtp_from_email",
  "smtp_from_name",
  "reservation_expire_duration_mins",
  "reservation_hold_duration_mins",
  "has_location",
  "has_sublocation",
  "has_movie_scheduler",
  "has_calender_scheduler",
  "is_active",
]);

function toIntOrNull(value: unknown): number | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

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

        const existing = await prisma.organization.findUnique({
            where: { id }
        });

        if (!existing) {
            throw new Error("Organization was not found");
        }

        const data: Record<string, any> = {};
        let tax_type_ids: number[] | undefined;

        Object.entries(payload).forEach(([key, value]) => {
            if (key === "tax_type_ids") {
                if (Array.isArray(value)) {
                    tax_type_ids = value.map((id) => Number(id)).filter((n) => Number.isFinite(n));
                }
            } else if (!ORGANIZATION_SETTINGS_DATA_KEYS.has(key) || value === undefined) {
                return;
            } else if (
                key === "currency_id" ||
                key === "timezone_id" ||
                key === "country_id" ||
                key === "city_id"
            ) {
                const coerced = toIntOrNull(value);
                if (coerced !== undefined) {
                    data[key] = coerced;
                }
            } else {
                data[key] = value;
            }
        });

        if (data['has_calender_scheduler'] === true) {
            data['has_movie_scheduler'] = false;
        }
        if (data['has_movie_scheduler'] === true) {
            data['has_calender_scheduler'] = false;
        }

        return await prisma.$transaction(async (tx) => {
            if (tax_type_ids !== undefined) {
                await tx.organization_tax_type.updateMany({
                    where: {
                        organization_id: id,
                        is_deleted: false,
                    },
                    data: {
                        is_deleted: true,
                        is_active: false,
                    },
                });

                if (tax_type_ids.length > 0) {
                    const taxTypeMappings = tax_type_ids.map((tax_type_id) => ({
                        organization_id: id,
                        tax_type_id,
                        is_active: true,
                        is_deleted: false,
                    }));

                    await tx.organization_tax_type.createMany({
                        data: taxTypeMappings,
                    });
                }
            }

            return tx.organization.update({
                where: { id },
                data,
                include: {
                    organizationTaxTypes: {
                        where: {
                            is_deleted: false,
                        },
                    },
                },
            });
        });
    }

}