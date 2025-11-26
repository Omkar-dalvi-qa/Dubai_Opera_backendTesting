import moment from "moment-timezone";
import { prisma } from "../../src/config/prisma";

export async function seedTimezone(): Promise<void> {
    console.log("⏰ Seeding timezones...");

    const zoneNames = moment.tz.names();

    for (const name of zoneNames) {
        const zone = moment.tz(name);

        const abbreviation = zone.format("z") || "N/A";
        const isDST = zone.isDST();

        await prisma.timezone.upsert({
            where: { name },
            update: {
                abbreviation,
                isDST,
            },
            create: {
                name,
                abbreviation,
                isDST,
                is_active: true,
                is_deleted: false,
            },
        });
    }

    console.log("✅ Timezones seeded successfully");
}
