import { CastAndCrewType } from '@prisma/client';
import { prisma } from '../../src/config/prisma';
import { ProductService } from '../../src/modules/dashboard/products/products.service';

export async function seedEvents(organization_id: number): Promise<number[]> {
  console.log('🎭 Seeding Dubai Opera events...');

  const productService = new ProductService();

  const businessUnit = await prisma.business_unit.findFirst({
    where: { organization_id, code: 'DXB-OPERA', is_deleted: false, is_active: true },
    select: { id: true, name: true },
  });
  if (!businessUnit) {
    throw new Error('Dubai Opera business unit not found. Please run business unit seed first.');
  }

  const location = await prisma.location.findFirst({
    where: { business_unit_id: businessUnit.id, is_deleted: false, is_active: true },
    select: { id: true, name: true },
  });
  if (!location) {
    throw new Error('Dubai Opera location not found. Please run location seed first.');
  }

  const category = await prisma.category.findFirst({
    where: { is_deleted: false, is_active: true },
    select: { id: true },
  });
  if (!category) {
    throw new Error('No active category found. Please run category seed first.');
  }

  const [webChannel, posChannel] = await Promise.all([
    prisma.sale_channel.findFirst({
      where: { code: 'WEB', is_active: true },
      select: { id: true },
    }),
    prisma.sale_channel.findFirst({
      where: { code: 'POS', is_active: true },
      select: { id: true },
    }),
  ]);
  if (!webChannel || !posChannel) {
    throw new Error('WEB/POS sale channels not found. Please run sale channel seed first.');
  }

  const priceCards = await prisma.price_card.findMany({
    where: {
      business_unit_id: businessUnit.id,
      name: { in: ['Matinee - Dubai Opera', 'Evening - Dubai Opera', 'VIP Boxes - Dubai Opera'] },
      is_deleted: false,
      is_active: true,
    },
    select: { id: true, name: true },
  });
  const priceCardMap = new Map(priceCards.map((p) => [p.name, p.id]));
  const matineePriceCardId = priceCardMap.get('Matinee - Dubai Opera');
  const eveningPriceCardId = priceCardMap.get('Evening - Dubai Opera');
  const vipPriceCardId = priceCardMap.get('VIP Boxes - Dubai Opera');
  if (!matineePriceCardId || !eveningPriceCardId || !vipPriceCardId) {
    throw new Error('Dubai Opera price cards not found. Please run price card seed first.');
  }

  const allTimeSlotRanges = await prisma.time_slot_range.findMany({
    where: { is_deleted: false },
    select: { id: true, start_time: true, end_time: true },
  });
  const firstTimeSlot = allTimeSlotRanges.find(
    (t) =>
      t.start_time.getUTCHours() === 14 &&
      t.start_time.getUTCMinutes() === 0 &&
      t.end_time.getUTCHours() === 17 &&
      t.end_time.getUTCMinutes() === 0,
  );
  const secondTimeSlot = allTimeSlotRanges.find(
    (t) =>
      t.start_time.getUTCHours() === 19 &&
      t.start_time.getUTCMinutes() === 0 &&
      t.end_time.getUTCHours() === 22 &&
      t.end_time.getUTCMinutes() === 30,
  );
  if (!firstTimeSlot || !secondTimeSlot) {
    throw new Error('Required event time slot ranges not found. Please run time slot seed first.');
  }

  const firstTimeSlotId = firstTimeSlot.id;
  const secondTimeSlotId = secondTimeSlot.id;

  const castAndCrewData = [
    { name: 'Nora Al Mansoori', type: CastAndCrewType.CAST, description: 'Lead performer' },
    { name: 'Luca Moretti', type: CastAndCrewType.CAST, description: 'Guest soloist' },
    { name: 'Samir Khan', type: CastAndCrewType.CREW, description: 'Stage director' },
    { name: 'Elena Petrova', type: CastAndCrewType.CREW, description: 'Production manager' },
    { name: 'Ovation Media', type: CastAndCrewType.PARTNERS, description: 'Media partner' },
    { name: 'Royal Arts Trust', type: CastAndCrewType.SPONSORS, description: 'Event sponsor' },
  ];

  const castAndCrewIds: number[] = [];
  for (const item of castAndCrewData) {
    const existing = await prisma.cast_and_crew.findFirst({
      where: { name: item.name, type: item.type, is_deleted: false },
      select: { id: true },
    });
    if (existing) {
      await prisma.cast_and_crew.update({
        where: { id: existing.id },
        data: { description: item.description, is_active: true },
      });
      castAndCrewIds.push(existing.id);
    } else {
      const created = await prisma.cast_and_crew.create({
        data: {
          name: item.name,
          type: item.type,
          description: item.description,
          image_url: `https://picsum.photos/seed/${encodeURIComponent(item.name)}/800/600`,
          is_active: true,
          is_deleted: false,
        },
        select: { id: true },
      });
      castAndCrewIds.push(created.id);
    }
  }
  if (castAndCrewIds.length === 0) {
    throw new Error('Cast and crew seed setup failed.');
  }

//   const mainAuditoriumSubLocationId = subLocationMap.get('Main Auditorium') ?? null;
//   const studioTheatreSubLocationId = subLocationMap.get('Studio Theatre') ?? null;
//   const fallbackSubLocationId = subLocations[0]?.id;
//   if (!fallbackSubLocationId) {
//     throw new Error('No sub-location available for Dubai Opera.');
//   }
  const titles = [
    'Swan Lake Reimagined',
    'Arabian Nights Symphony',
    'Desert Jazz Evenings',
    'Opera Under The Stars',
    'Rhythm Of Andalusia',
    'Legends In Concert',
    'Moonlight Ballet Gala',
    'Strings Of The Emirates',
    'The Grand Overture',
    'Voices Of The Silk Road',
    'Cinematic Orchestra Live',
    'Echoes Of Vienna',
    'Classics At Dusk',
    'A Night In Naples',
    'Imperial Waltz Collection',
    'Theatre Of Light',
    'Symphonic Horizons',
    'Flamenco Fire Suite',
    'Noir Piano Sessions',
    'Finale Of The Season',
  ];
  const themes = [
    'Classical Ballet',
    'Orchestral Crossover',
    'Jazz Ensemble',
    'Opera Highlights',
    'Spanish Fusion',
    'International Hits',
    'Dance Production',
    'String Orchestra',
    'Opening Night',
    'World Music',
    'Film Scores',
    'European Classics',
    'Contemporary Classical',
    'Italian Opera',
    'Viennese Program',
    'Immersive Theatre',
    'Symphonic Pop',
    'Flamenco Showcase',
    'Piano Recital',
    'Season Closing',
  ];
  const dressCodes = ['Black Tie', 'Smart Formal', 'Elegant Casual', 'National Attire Welcome'];
  const timelineHeadings = ['Know Before You Go', 'Your Evening Flow', 'Arrival And Show Flow'];
  const timelineSubHeadings = [
    'Doors open 45 minutes before show time',
    'Please arrive early for smooth entry',
    'Late entry is subject to venue policy',
  ];

  const createdOrUpdatedProductIds: number[] = [];
  let createdCount = 0;
  let updatedCount = 0;

  for (let i = 1; i <= 20; i++) {
    const padded = i.toString().padStart(2, '0');
    const eventName = `${titles[i - 1]} - Edition ${padded}`;
    const slug = `dubai-opera-event-${padded}`;
    const isSeatBookingEnabled = i % 2 === 0;
    const theme = themes[i - 1] ?? 'Live Performance';
    const dressCode = dressCodes[(i - 1) % dressCodes.length];
    const heading = timelineHeadings[(i - 1) % timelineHeadings.length];
    const subHeading = timelineSubHeadings[(i - 1) % timelineSubHeadings.length];
    const webPriceCardId = i % 5 === 0 ? vipPriceCardId : matineePriceCardId;
    const posPriceCardId = i % 4 === 0 ? vipPriceCardId : eveningPriceCardId;
    // const targetSubLocationId =
    //   i % 2 === 0
    //     ? (mainAuditoriumSubLocationId ?? fallbackSubLocationId)
    //     : (studioTheatreSubLocationId ?? fallbackSubLocationId);
    const eventDate1 = new Date(Date.UTC(2026, 4, i, 0, 0, 0, 0));
    const eventDate2 = new Date(Date.UTC(2026, 4, i + 10, 0, 0, 0, 0));

    const screenName = isSeatBookingEnabled
      ? `Dubai Opera Screen ${i % 2 === 0 ? 'Main' : 'Studio'}`
      : `Dubai Opera Flex Screen ${padded}`;
    const screenCode = `DO-SCR-${padded}`;
    let screenId: number | null = null;
    let layoutId: number | null = null;

    const existingScreen = await prisma.screen.findFirst({
      where: { business_unit_id: businessUnit.id, code: screenCode, is_deleted: false },
      select: { id: true, active_screen_layout_id: true },
    });

    if (existingScreen) {
      screenId = existingScreen.id;
      let existingLayout = await prisma.screen_layout.findFirst({
        where: { screen_id: existingScreen.id, label: `Seed Layout ${padded}`, is_deleted: false },
        select: { id: true },
      });
      if (!existingLayout) {
        existingLayout = await prisma.screen_layout.create({
          data: {
            screen_id: existingScreen.id,
            label: `Seed Layout ${padded}`,
            is_draft: false,
            sl_row_num_tot: 10,
            sl_col_num_tot: 20,
            layout_seats: [],
            screen_meta_data: {},
            is_active: true,
            is_deleted: false,
          },
          select: { id: true },
        });
      }
      layoutId = existingLayout.id;
      if (!existingScreen.active_screen_layout_id) {
        await prisma.screen.update({
          where: { id: existingScreen.id },
          data: { active_screen_layout_id: layoutId },
        });
      }
    } else {
      const createdScreen = await prisma.screen.create({
        data: {
          name: screenName,
          code: screenCode,
          description: `Seeded screen for ${eventName}`,
          business_unit_id: businessUnit.id,
          location_id: location.id,
          is_active: true,
          is_deleted: false,
        },
        select: { id: true },
      });
      screenId = createdScreen.id;
      const createdLayout = await prisma.screen_layout.create({
        data: {
          screen_id: createdScreen.id,
          label: `Seed Layout ${padded}`,
          is_draft: false,
          sl_row_num_tot: 10,
          sl_col_num_tot: 20,
          layout_seats: [],
          screen_meta_data: {},
          is_active: true,
          is_deleted: false,
        },
        select: { id: true },
      });
      layoutId = createdLayout.id;
      await prisma.screen.update({
        where: { id: createdScreen.id },
        data: { active_screen_layout_id: createdLayout.id },
      });
    }

    const basePayload = {
      name: eventName,
      description: `${eventName} brings a ${theme.toLowerCase()} experience with curated performances and premium production quality at Dubai Opera.`,
      shortDescription: `${theme} showcase at Dubai Opera`,
      product_type: 'EVENT' as const,
      status: 'PUBLISHED' as const,
      business_unit_id: businessUnit.id,
      location_id: location.id,
      sub_location_id: null,
      category_id: category.id,
      is_tax_inclusive: true,
      product_prices: [
        { sale_channel_id: webChannel.id, price_card_id: webPriceCardId, is_active: true },
        { sale_channel_id: posChannel.id, price_card_id: posPriceCardId, is_active: true },
      ],
      distribution_channel: [
        {
          business_unit_id: businessUnit.id,
          location_id: location.id,
          sub_location_id: null,
        },
      ],
      product_time_slots: [firstTimeSlotId, secondTimeSlotId],
      is_grouping: i % 3 === 0 || i % 7 === 0,
      event_terms_and_conditions: `${eventName} entry is valid only for the selected date and time. Re-entry rules and venue guidelines apply.`,
      event_dress_code_description: `${dressCode} dress code for this event.`,
      event_dress_code_image_url: `https://picsum.photos/seed/dress-${padded}/1200/600`,
      event_timeline_heading: heading,
      event_timeline_subheading: subHeading,
      event_cast_and_crew_description: `Featuring artists and production crew for the ${theme.toLowerCase()} program.`,
      event_thumbnail_url: `https://picsum.photos/seed/thumb-${padded}/1280/720`,
      event_media_url: `https://picsum.photos/seed/media-${padded}/1920/1080`,
      event_seo_title: `${eventName} | Dubai Opera`,
      event_seo_description: `Book ${eventName} tickets and experience ${theme.toLowerCase()} at Dubai Opera.`,
      event_seo_keywords: ['dubai opera', 'live event', theme.toLowerCase(), eventName.toLowerCase()],
      event_seo_image_url: `https://picsum.photos/seed/seo-${padded}/1200/630`,
      event_seo_image_alt_text: `${eventName} poster`,
    };

    let productId: number;
    const existing = await prisma.product.findFirst({
      where: {
        organization_id,
        slug,
        is_deleted: false,
        product_type: 'EVENT',
      },
      select: { id: true },
    });

    if (existing) {
      productId = existing.id;
      updatedCount++;
    } else {
      const createdProduct: any = await productService.createProduct(organization_id, basePayload);
      productId = createdProduct.id;
      createdCount++;
    }

    await productService.updateProduct(organization_id, productId, {
      ...basePayload,
      event_configs: [
        {
          date: eventDate1,
          time_slot_id: firstTimeSlotId,
          price_card_id: matineePriceCardId,
          screen_id: isSeatBookingEnabled ? screenId : null,
          layout_id: isSeatBookingEnabled ? layoutId : null,
          capacity: isSeatBookingEnabled ? null : 400 + i,
          is_seat_booking_enabled: isSeatBookingEnabled,
          registration_start_date: new Date(Date.UTC(2026, 3, i, 0, 0, 0, 0)),
          registration_end_date: new Date(Date.UTC(2026, 4, i + 5, 0, 0, 0, 0)),
          is_active: true,
        },
        {
          date: eventDate2,
          time_slot_id: secondTimeSlotId,
          price_card_id: i % 4 === 0 ? vipPriceCardId : eveningPriceCardId,
          screen_id: isSeatBookingEnabled ? screenId : null,
          layout_id: isSeatBookingEnabled ? layoutId : null,
          capacity: isSeatBookingEnabled ? null : 350 + i,
          is_seat_booking_enabled: isSeatBookingEnabled,
          registration_start_date: new Date(Date.UTC(2026, 3, i, 0, 0, 0, 0)),
          registration_end_date: new Date(Date.UTC(2026, 4, i + 5, 0, 0, 0, 0)),
          is_active: true,
        },
      ],
      event_cast_and_crew: (() => {
        const primaryCastAndCrewId = castAndCrewIds[0] as number;
        const leadId = castAndCrewIds[i % castAndCrewIds.length] ?? primaryCastAndCrewId;
        const featuredId = castAndCrewIds[(i + 1) % castAndCrewIds.length] ?? primaryCastAndCrewId;
        const directorId = castAndCrewIds[(i + 2) % castAndCrewIds.length] ?? primaryCastAndCrewId;
        const producerId = castAndCrewIds[(i + 3) % castAndCrewIds.length] ?? primaryCastAndCrewId;
        return [
          {
            cast_and_crew_id: leadId,
            stage_name: 'Lead Artist',
            sort_order: 1,
            is_active: true,
          },
          {
            cast_and_crew_id: featuredId,
            stage_name: 'Featured Artist',
            sort_order: 2,
            is_active: true,
          },
          {
            cast_and_crew_id: directorId,
            stage_name: 'Director',
            sort_order: 3,
            is_active: true,
          },
          {
            cast_and_crew_id: producerId,
            stage_name: 'Producer',
            sort_order: 4,
            is_active: true,
          },
        ];
      })(),
      event_timeline: [
        {
          title: 'Doors Open',
          description: `Welcome and foyer access for ${eventName}`,
          duration: 20 + (i % 3) * 5,
          sort_order: 1,
          is_active: true,
        },
        {
          title: 'Main Performance',
          description: `${theme} headline segment`,
          duration: 90 + (i % 4) * 15,
          sort_order: 2,
          is_active: true,
        },
        {
          title: 'Finale',
          description: 'Curtain call and closing sequence',
          duration: 15 + (i % 3) * 5,
          sort_order: 3,
          is_active: true,
        },
      ],
      event_gallery: [
        { image_url: `https://picsum.photos/seed/gallery-a-${padded}/1200/800`, sort_order: 1, is_active: true },
        { image_url: `https://picsum.photos/seed/gallery-b-${padded}/1200/800`, sort_order: 2, is_active: true },
        { image_url: `https://picsum.photos/seed/gallery-c-${padded}/1200/800`, sort_order: 3, is_active: true },
      ],
    });

    createdOrUpdatedProductIds.push(productId);
  }

  console.log(
    `✅ Dubai Opera events seeded successfully! (Created: ${createdCount}, Updated: ${updatedCount})`,
  );

  return createdOrUpdatedProductIds;
}

if (require.main === module) {
  (async () => {
    try {
      const organization = await prisma.organization.findFirst({
        where: { is_deleted: false, is_active: true },
        select: { id: true },
      });
      if (!organization) {
        throw new Error('Organization must be seeded first.');
      }
      await seedEvents(organization.id);
      console.log('Event seeding completed.');
    } catch (err) {
      console.error('Event seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}
