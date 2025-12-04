import { prisma } from '../../src/config/prisma';

export async function seedSaleChannels(): Promise<void> {
  console.log('🛒 Seeding sale channels...');

  // Get all sale channel types
  const saleChannelTypes = await prisma.sale_channel_type.findMany({
    where: { is_deleted: false },
  });

  if (saleChannelTypes.length === 0) {
    throw new Error('Sale channel types must be seeded first. Please run sale channel types seed.');
  }

  // Create a map of codes to IDs for easy lookup
  const typeMap = new Map<string, string>();
  saleChannelTypes.forEach(type => {
    typeMap.set(type.code, type.id);
  });

  const saleChannels = [
    // 2 APP channels
    {
      name: 'Mobile App Channel',
      code: 'MOBILE_APP',
      sale_channel_type_code: 'APP',
      commission_type: 'PERCENTAGE',
      commission_definition: { percentage: 2.5 },
      support_email: 'support@mobileapp.example.com',
      support_phone: '+1-555-1001',
      rate_override_allowed: false,
      is_active: true,
    },
    {
      name: 'iOS App Channel',
      code: 'IOS_APP',
      sale_channel_type_code: 'APP',
      commission_type: 'PERCENTAGE',
      commission_definition: { percentage: 2.0 },
      support_email: 'support@iosapp.example.com',
      support_phone: '+1-555-1008',
      rate_override_allowed: false,
      is_active: true,
    },
    // 2 WEB channels
    {
      name: 'Web Portal Channel',
      code: 'WEB_PORTAL',
      sale_channel_type_code: 'WEB',
      commission_type: 'PERCENTAGE',
      commission_definition: { percentage: 3.0 },
      support_email: 'support@webportal.example.com',
      support_phone: '+1-555-1002',
      rate_override_allowed: true,
      is_active: true,
    },
    {
      name: 'E-Commerce Website',
      code: 'ECOMMERCE_WEB',
      sale_channel_type_code: 'WEB',
      commission_type: 'PERCENTAGE',
      commission_definition: { percentage: 2.8 },
      support_email: 'support@ecommerce.example.com',
      support_phone: '+1-555-1009',
      rate_override_allowed: true,
      is_active: true,
    },
    // 2 POS channels
    {
      name: 'Point of Sale Channel',
      code: 'POS_CHANNEL',
      sale_channel_type_code: 'POS',
      commission_type: 'FIXED',
      commission_definition: { fixed_amount: 0 },
      support_email: 'support@pos.example.com',
      support_phone: '+1-555-1003',
      rate_override_allowed: true,
      is_active: true,
    },
    {
      name: 'Retail POS Terminal',
      code: 'RETAIL_POS',
      sale_channel_type_code: 'POS',
      commission_type: 'FIXED',
      commission_definition: { fixed_amount: 0 },
      support_email: 'support@retailpos.example.com',
      support_phone: '+1-555-1010',
      rate_override_allowed: true,
      is_active: true,
    },
    // 2 KIOSK channels
    {
      name: 'Self-Service Kiosk Channel',
      code: 'KIOSK_CHANNEL',
      sale_channel_type_code: 'KIOSK',
      commission_type: 'PERCENTAGE',
      commission_definition: { percentage: 1.5 },
      support_email: 'support@kiosk.example.com',
      support_phone: '+1-555-1004',
      rate_override_allowed: false,
      is_active: true,
    },
    {
      name: 'Touch Screen Kiosk',
      code: 'TOUCH_KIOSK',
      sale_channel_type_code: 'KIOSK',
      commission_type: 'PERCENTAGE',
      commission_definition: { percentage: 1.2 },
      support_email: 'support@touchkiosk.example.com',
      support_phone: '+1-555-1011',
      rate_override_allowed: false,
      is_active: true,
    },
    // 4 THIRD_PARTY channels (will seed only 2)
    {
      name: 'Eventbrite Integration',
      code: 'EVENTBRITE',
      sale_channel_type_code: 'THIRD_PARTY',
      commission_type: 'PERCENTAGE',
      commission_definition: { percentage: 6.9 },
      api_credentials: {
        api_key: 'sample_api_key',
        api_secret: 'sample_api_secret',
      },
      integration_details: {
        provider: 'Eventbrite',
        api_version: 'v3',
        webhook_url: 'https://api.example.com/webhooks/eventbrite',
      },
      support_email: 'support@eventbrite.example.com',
      support_phone: '+1-555-1005',
      rate_override_allowed: false,
      is_active: true,
    },
    {
      name: 'Ticketmaster Integration',
      code: 'TICKETMASTER',
      sale_channel_type_code: 'THIRD_PARTY',
      commission_type: 'PERCENTAGE',
      commission_definition: { percentage: 8.5 },
      api_credentials: {
        api_key: 'sample_api_key',
        api_secret: 'sample_api_secret',
      },
      integration_details: {
        provider: 'Ticketmaster',
        api_version: 'v2',
        webhook_url: 'https://api.example.com/webhooks/ticketmaster',
      },
      support_email: 'support@ticketmaster.example.com',
      support_phone: '+1-555-1006',
      rate_override_allowed: false,
      is_active: true,
    },
    {
      name: 'StubHub Integration',
      code: 'STUBHUB',
      sale_channel_type_code: 'THIRD_PARTY',
      commission_type: 'PERCENTAGE',
      commission_definition: { percentage: 7.5 },
      api_credentials: {
        api_key: 'sample_api_key',
        api_secret: 'sample_api_secret',
      },
      integration_details: {
        provider: 'StubHub',
        api_version: 'v1',
        webhook_url: 'https://api.example.com/webhooks/stubhub',
      },
      support_email: 'support@stubhub.example.com',
      support_phone: '+1-555-1012',
      rate_override_allowed: false,
      is_active: true,
    },
    {
      name: 'Vivid Seats Integration',
      code: 'VIVID_SEATS',
      sale_channel_type_code: 'THIRD_PARTY',
      commission_type: 'PERCENTAGE',
      commission_definition: { percentage: 9.0 },
      api_credentials: {
        api_key: 'sample_api_key',
        api_secret: 'sample_api_secret',
      },
      integration_details: {
        provider: 'Vivid Seats',
        api_version: 'v2',
        webhook_url: 'https://api.example.com/webhooks/vividseats',
      },
      support_email: 'support@vividseats.example.com',
      support_phone: '+1-555-1013',
      rate_override_allowed: false,
      is_active: true,
    },
    // 2 GROUP channels
    {
      name: 'Group Sales Channel',
      code: 'GROUP_SALES',
      sale_channel_type_code: 'GROUP',
      commission_type: 'PERCENTAGE',
      commission_definition: { percentage: 5.0 },
      support_email: 'groupsales@example.com',
      support_phone: '+1-555-1007',
      rate_override_allowed: true,
      is_active: true,
    },
    {
      name: 'Corporate Group Bookings',
      code: 'CORPORATE_GROUP',
      sale_channel_type_code: 'GROUP',
      commission_type: 'PERCENTAGE',
      commission_definition: { percentage: 4.5 },
      support_email: 'corporate@example.com',
      support_phone: '+1-555-1014',
      rate_override_allowed: true,
      is_active: true,
    },
  ];

  let createdCount = 0;
  let updatedCount = 0;

  for (const channel of saleChannels) {
    try {
      const sale_channel_type_id = typeMap.get(channel.sale_channel_type_code);
      if (!sale_channel_type_id) {
        console.error(
          `❌ Skipping sale channel ${channel.code}: Sale channel type ${channel.sale_channel_type_code} not found`,
        );
        continue;
      }

      // Check if channel exists using the unique constraint
      const existing = await prisma.sale_channel.findFirst({
        where: {
          name: channel.name,
          code: channel.code,
          is_deleted: false,
        },
      });

      let saleChannel;
      if (existing) {
        saleChannel = await prisma.sale_channel.update({
          where: { id: existing.id },
          data: {
            commission_type: channel.commission_type,
            commission_definition: channel.commission_definition as any,
            api_credentials: channel.api_credentials as any,
            integration_details: channel.integration_details as any,
            support_email: channel.support_email,
            support_phone: channel.support_phone,
            rate_override_allowed: channel.rate_override_allowed,
            is_active: channel.is_active,
            sale_channel_type_id,
          },
        });
        updatedCount++;
      } else {
        saleChannel = await prisma.sale_channel.create({
          data: {
            name: channel.name,
            code: channel.code,
            commission_type: channel.commission_type,
            commission_definition: channel.commission_definition as any,
            api_credentials: channel.api_credentials as any,
            integration_details: channel.integration_details as any,
            support_email: channel.support_email,
            support_phone: channel.support_phone,
            rate_override_allowed: channel.rate_override_allowed,
            is_active: channel.is_active,
            sale_channel_type_id,
          },
        });
        createdCount++;
      }

      console.log(`  ✅ Sale channel seeded: ${saleChannel.name} (${saleChannel.code})`);
    } catch (error) {
      console.error(`❌ Error seeding sale channel ${channel.code}:`, error);
    }
  }

  console.log(
    `✅ Sale channels seeded successfully! (Created: ${createdCount}, Updated: ${updatedCount})`,
  );
}

if (require.main === module) {
  (async () => {
    try {
      await seedSaleChannels();
      console.log('Sale channels seeding completed.');
    } catch (err) {
      console.error('Sale channels seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}
