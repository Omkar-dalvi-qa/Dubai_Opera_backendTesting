import { prisma } from '@/config/prisma';
import { CreateBusinessUnitPayload, UpdateBusinessUnitPayload } from './business-unit.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import {
  isBusinessUnitUser,
  isLocationUser,
  isOrganizationUser,
  isSubLocationUser,
} from '@/utils/commonFunctions';
import { updateScheduleCapacityRecords } from '@/utils/capacity.service';

function timeStringToDate(value: string | null | undefined): Date | null {
  if (value == null || value === '') return null;
  const parts = value.split(':');
  const h = parseInt(parts[0] ?? '', 10);
  const m = parseInt(parts[1] ?? '', 10);
  if (isNaN(h) || isNaN(m)) return null;
  return new Date(1970, 0, 1, h, m, 0, 0);
}

function dateToTimeString(d: Date | null): string | null {
  if (!d) return null;
  const h = d.getHours();
  const m = d.getMinutes();
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export class BusinessUnitService {
  async getHeaderBusinessUnits(user: AuthenticatedRequest['user']) {
    const { organization, business_unit } = user.data_scope;

    if (!organization) {
      throw new Error('User is not assigned to any organization');
    }

    const where: any = {
      is_deleted: false,
      is_active: true,
      organization_id: organization,
    };

    if (isBusinessUnitUser(user.data_scope)) {
      where.id = { in: business_unit };
    }

    if (isLocationUser(user.data_scope) || isSubLocationUser(user.data_scope)) {
      where.id = { in: ['__NO_VALUE__'] };
    }

    return prisma.business_unit.findMany({
      where,
      select: {
        id: true,
        name: true,
        timezone: {
          select: {
            name: true,
          },
        },
        country: {
          include: {
            currency: {
              select: {
                name: true,
                code: true,
                symbol: true
              },
            },
          },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async getAllBusinessUnits(query: any, user: AuthenticatedRequest['user']) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { organization, business_unit } = user.data_scope;

    if (!organization) {
      throw new Error('User is not assigned to any organization');
    }

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query,
      searchFields: [
        { field: 'name' },
        { field: 'code' },
        { field: 'phone_primary' },
        { field: 'email_primary' },
        { field: 'registration_number' },
      ],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'organization_id', field: 'organization_id', type: 'string' },
        { key: 'created_at_min', field: 'created_at', type: 'date' },
        { key: 'created_at_max', field: 'created_at', type: 'date' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'name', field: 'name' },
        { key: 'code', field: 'code' },
        { key: 'is_active', field: 'is_active' },
        { key: 'timezone', model: 'timezone', field: 'name' },
        { key: 'city', model: 'city', field: 'name' },
        { key: 'registration_number', field: 'registration_number' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.business_unit,
    });

    if (query.is_all === 'true' || query.is_all === true) {
      queryWhere.AND.push({ is_active: true });
    }

    // Build additional conditions for data scope
    const additionalConditions: any[] = [];

    console.log('user.data_scope', user);
    if (!user.is_super_admin) {
      if (isBusinessUnitUser(user.data_scope)) {
        additionalConditions.push({ id: { in: business_unit } });
      }
    }
    if (isOrganizationUser(user.data_scope)) {
      additionalConditions.push({ organization_id: organization });
    }
    if (isLocationUser(user.data_scope)) {
      additionalConditions.push({ id: { in: ['__NO_VALUE__'] } });
    }
    if (isSubLocationUser(user.data_scope)) {
      additionalConditions.push({ id: { in: ['__NO_VALUE__'] } });
    }

    // Merge queryWhere (which already has AND structure) with additional conditions
    let where: any;
    if (queryWhere.AND && Array.isArray(queryWhere.AND)) {
      // If queryWhere already has AND structure, merge additional conditions into it
      where = {
        AND: [...queryWhere.AND, ...additionalConditions],
      };
    } else {
      // If queryWhere is a simple object, create AND structure
      where = {
        AND: [...(Object.keys(queryWhere).length > 0 ? [queryWhere] : []), ...additionalConditions],
      };
    }

    const isLimited = query.is_limited === 'true' || query.is_limited === true;

    // ── Fetch org feature flags once for BU-level validation ──────────────
    const orgRecord = await prisma.organization.findFirst({
      where: { id: organization, is_deleted: false, is_active: true },
      select: {
        has_cashcard: true,
        has_event: true,
        has_course: true,
        has_location: true,
        has_sublocation: true,
        has_fnb: true,
        has_calender_scheduler: true,
        has_movie_scheduler: true,
      },
    });
    // ──────────────────────────────────────────────────────────────────────

    const [businessUnitsData, total] = await Promise.all([
      isLimited
        ? prisma.business_unit.findMany({
          skip,
          take,
          where,
          orderBy,
          select: {
            id: true,
            name: true,
            has_course: true,
            has_cashcard: true,
            has_event: true,
          },
        })
        : prisma.business_unit.findMany({
          skip,
          take,
          where,
          orderBy,
          include: {
            timezone: {
              select: {
                name: true,
              },
            },
            city: {
              select: {
                name: true,
              },
            },
          },
        }),
      prisma.business_unit.count({ where }),
    ]);

    // ── Map + validate BU feature flags against org feature flags ──────────
    const businessUnits = isLimited
      ? businessUnitsData.map((unit: any) => ({
          ...unit,
          has_cashcard: unit.has_cashcard && (orgRecord?.has_cashcard ?? false),
          has_event:    unit.has_event    && (orgRecord?.has_event    ?? false),
          has_course:   unit.has_course   && (orgRecord?.has_course   ?? false),
        }))
      : businessUnitsData.map((unit: any) => ({
          ...unit,
          timezone:     unit.timezone?.name || null,
          city:         unit.city?.name     || null,
          opening_hours: dateToTimeString(unit.opening_hours),
          closing_hours: dateToTimeString(unit.closing_hours),
          has_cashcard: unit.has_cashcard && (orgRecord?.has_cashcard ?? false),
          has_event:    unit.has_event    && (orgRecord?.has_event    ?? false),
          has_course:   unit.has_course   && (orgRecord?.has_course   ?? false),
        }));
    // ──────────────────────────────────────────────────────────────────────

    const dataToSend = {
      pageHeader: {
        title: 'Business Units',
        key: 'business_units',
        showSearch: true,
        showAdd: true,
        addType: 'page', // drawer,modal,page
        showDateRangeFilter: false,
        filterBy: [
          {
            key: 'is_active',
            label: 'Status',
            type: 'boolean',
            options: [
              {
                label: 'Active',
                value: true,
              },
              {
                label: 'Inactive',
                value: false,
              },
            ],
          },
        ],
      },
      tableHeader: [
        {
          key: 'name',
          title: 'Name',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'city',
          title: 'City',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'registration_number',
          title: 'Registration Number',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'is_active',
          title: 'Active',
          type: 'boolean',
          width: 150,
          sortable: true,
        },
      ],
      data: businessUnits,
    };

    return { businessUnits: dataToSend, total };
  }

  /**
   * Event scheduler: active business units with `has_event`, scoped like list APIs.
   * Returns `opening_time` / `closing_time` as "HH:mm" for dashboard grids.
   */
  async getEventBusinessUnits(user: AuthenticatedRequest['user']) {
    const { business_unit } = user.data_scope;

    const additionalConditions: Record<string, unknown>[] = [];

    if (isBusinessUnitUser(user.data_scope)) {
      additionalConditions.push({ id: { in: business_unit } });
    }

    const where: Record<string, unknown> = {
      is_deleted: false,
      is_active: true,
      has_event: true,
    };
    if (additionalConditions.length > 0) {
      where['AND'] = additionalConditions;
    }

    const rows = await prisma.business_unit.findMany({
      where,
      select: {
        id: true,
        name: true,
        opening_hours: true,
        closing_hours: true,
      },
      orderBy: { name: 'asc' },
    });

    return rows.map((bu) => ({
      id: bu.id,
      name: bu.name,
      opening_time: dateToTimeString(bu.opening_hours) ?? '09:00',
      closing_time: dateToTimeString(bu.closing_hours) ?? '17:00',
    }));
  }

  async getBusinessUnitById(id: number) {
    let businessUnit = {};
    const businessUnitData = await prisma.business_unit.findFirst({
      where: { id: id, is_deleted: false },
      include: {
        country: {
          include: {
            currency: {
              select: {
                id: true,
                code: true,
                symbol: true,
              },
            },
          },
        },
        business_unit_tax_types: {
          select: {
            tax_type_id: true,
          },
        },
        business_unit_role_mapper: {
          where: {
            is_deleted: false,
            is_active: true,
          },
          select: {
            role: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        businessUnitInstructorRoles: {
          where: {
            is_deleted: false,
          },
          select: {
            id: true,
            name: true,
            description: true,
            is_active: true,
          },
        },
        venueCapacities: {
          where: {
            is_deleted: false,
            venue_type: 'BUSINESS_UNIT',
          },
          select: {
            id: true,
            ticket_class_id: true,
            fixed_capacity: true,
            is_active: true,
            sort_order: true,
          },
        },
      },
    });

    if (!businessUnitData) {
      throw new Error('Business unit not found');
    }

    const {
      business_unit_role_mapper,
      venueCapacities,
      businessUnitInstructorRoles,
      country,
      ...businessUnitDataWithoutRelations
    } = businessUnitData;

    const currency = (country as any)?.currency
      ? { id: (country as any).currency.id, code: (country as any).currency.code, symbol: (country as any).currency.symbol }
      : null;

    businessUnit = {
      ...businessUnitDataWithoutRelations,
      currency,
      opening_hours: businessUnitDataWithoutRelations.opening_hours,
      closing_hours: businessUnitDataWithoutRelations.closing_hours,
      roles: business_unit_role_mapper.map(r => r.role.id),
      tax_type_id: businessUnitData.business_unit_tax_types.map((t: any) => t.tax_type_id),
      instructor_roles: businessUnitInstructorRoles
        .sort((a, b) => a.id - b.id)
        .map(role => ({
          id: role.id,
          name: role.name,
          description: role.description,
          is_active: role.is_active,
        })),
      classes: venueCapacities
        .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
        .map(vc => ({
          ticket_class_id: vc.ticket_class_id,
          sort_order: vc.sort_order,
          fixed_capacity: vc.fixed_capacity,
          is_active: vc.is_active,
        })),
    };

    return businessUnit;
  }

  async createBusinessUnit(payload: CreateBusinessUnitPayload, organization_id: number) {
    const {
      name,
      code,
      description,
      address_line1,
      city_id,
      country_id,
      timezone_id,
      phone_primary,
      phone_country_code,
      has_course,
      has_cashcard,
      has_event,
      is_paylater_allowed,
      paymentlink_expire_in_hours,
      allow_product_grouping,
      interval,
      opening_hours,
      closing_hours,
      is_franchise,
      is_active,
      roles,
      tax_type_id,
      logo_url,
      registration_number,
      email_primary,
      capacity_type,
      cumulative_capacity,
      classes,
      instructor_roles,
    } = payload;

    if (!organization_id) {
      throw new Error('Organization is not assigned to the user');
    }

    if (roles.length === 0) {
      throw new Error('At least one role is required');
    }

    const toTimeDateTime = (timeStr: string | null | undefined): Date | null => {
      if (!timeStr || timeStr.trim() === '') return null;
      return new Date(`1970-01-01T${timeStr}:00.000Z`);
    };

    const roleData = await prisma.roles.findMany({
      where: {
        id: { in: roles },
        is_deleted: false,
        organization_id: organization_id,
      },
      select: {
        id: true,
      },
    });

    for (const role of roles) {
      if (!roleData.some(r => r.id === role)) {
        throw new Error(`Invalid role provided`);
      }
    }

    const existingBusinessUnit = await prisma.business_unit.findFirst({
      where: {
        organization_id: organization_id,
        name,
        is_deleted: false,
      },
    });

    if (existingBusinessUnit) {
      throw new Error('Business unit already exists');
    }

    if (code) {
      const duplicateCode = await prisma.business_unit.findFirst({
        where: {
          organization_id: organization_id,
          code,
          is_deleted: false,
        },
      });

      if (duplicateCode) {
        throw new Error('Business unit code already exists for this organization');
      }
    }

    // Validate capacity fields
    if (capacity_type === undefined || cumulative_capacity === undefined) {
      throw new Error('Capacity type and cumulative capacity are required');
    }

    if (cumulative_capacity < 0) {
      throw new Error('Cumulative capacity must be a non-negative number');
    }

    // Validate ticket classes if provided
    if (classes && classes.length > 0) {
      const ticketClassIds = classes.map(c => c.ticket_class_id);
      const ticketClasses = await prisma.ticket_class.findMany({
        where: {
          id: { in: ticketClassIds },
          organization_id: organization_id,
          is_deleted: false,
        },
        select: {
          id: true,
        },
      });

      for (const classItem of classes) {
        if (!ticketClasses.some(tc => tc.id === classItem.ticket_class_id)) {
          throw new Error(`Invalid ticket class provided`);
        }

        if (capacity_type === 'FIXED' && classItem.fixed_capacity === undefined) {
          throw new Error(
            `Fixed capacity is required for ticket class when capacity type is FIXED`,
          );
        }

        if (
          classItem.fixed_capacity !== undefined &&
          (classItem.fixed_capacity < 0 || classItem.fixed_capacity > cumulative_capacity)
        ) {
          throw new Error(
            `Fixed capacity for ticket class must be between 0 and cumulative capacity`,
          );
        }
      }
    }

    const createData: any = {
      organization_id: organization_id,
      name,
      code: code ?? null,
      description: description ?? null,
      address_line1: address_line1 ?? null,
      city_id: city_id ?? null,
      country_id: country_id ?? null,
      timezone_id: timezone_id ?? null,
      phone_primary: phone_primary ?? null,
      phone_country_code: phone_country_code ?? null,
      has_course: has_course ?? false,
      has_cashcard: has_cashcard ?? false,
      has_event: has_event ?? false,
      is_paylater_allowed: is_paylater_allowed ?? false,
      paymentlink_expire_in_hours: paymentlink_expire_in_hours ?? 24,
      allow_product_grouping: allow_product_grouping ?? false,
      interval: interval ?? 15,
      opening_hours: toTimeDateTime(opening_hours ?? undefined),
      closing_hours: toTimeDateTime(closing_hours ?? undefined),
      is_franchise: is_franchise ?? false,
      is_active: is_active ?? true,
      is_deleted: false,
      logo_url: logo_url ?? null,
      registration_number: registration_number ?? null,
      email_primary: email_primary ?? null,
      capacity_type: capacity_type,
      cumulative_capacity: cumulative_capacity,
      business_unit_role_mapper: {
        create: roleData.map(r => ({
          role_id: r.id,
          organization_id: organization_id,
          is_active: true,
          is_deleted: false,
        })),
      },
      business_unit_tax_types: {
        create: tax_type_id?.map(t => ({
          tax_type_id: t,
          is_active: true,
          is_deleted: false,
        })),
      },
    };

    const newBusinessUnit = await prisma.business_unit.create({
      data: createData,
      select: undefined,
    });

    if (instructor_roles && instructor_roles.length > 0) {
      await prisma.business_unit_instructor_roles.createMany({
        data: instructor_roles.map(role => ({
          business_unit_id: newBusinessUnit.id,
          name: role.name.trim(),
          description: role.description?.trim() || null,
          is_active: role.is_active ?? true,
          is_deleted: false,
        })),
      });
    }

    // Create venue capacities if classes are provided
    if (classes && classes.length > 0) {
      await prisma.venue_capacity.createMany({
        data: classes.map((classItem, index) => ({
          venue_type: 'BUSINESS_UNIT',
          business_unit_id: newBusinessUnit.id,
          ticket_class_id: classItem.ticket_class_id,
          // Always set sort_order based on array position (1-based)
          sort_order: index + 1,
          fixed_capacity: classItem.fixed_capacity ?? null,
          is_active: classItem.is_active ?? true,
          is_deleted: false,
        })),
      });
    }

    return newBusinessUnit;
  }

  async updateBusinessUnit(
    id: number,
    payload: UpdateBusinessUnitPayload,
    organization_id: number,
  ) {
    const {
      name,
      code,
      description,
      address_line1,
      city_id,
      country_id,
      timezone_id,
      phone_primary,
      phone_country_code,
      has_course,
      has_cashcard,
      has_event,
      is_paylater_allowed,
      paymentlink_expire_in_hours,
      allow_product_grouping,
      interval,
      opening_hours,
      closing_hours,
      is_franchise,
      is_active,
      roles,
      tax_type_id,
      logo_url,
      registration_number,
      email_primary,
      capacity_type,
      cumulative_capacity,
      classes,
      instructor_roles,
    } = payload;

    if (!organization_id) {
      throw new Error('Organization is not assigned to the user');
    }

    // const toTimeDateTime = (timeStr: string | null | undefined): Date | null => {
    //   if (!timeStr || (typeof timeStr === 'string' && timeStr.trim() === '')) return null;
    //   return new Date(`1970-01-01T${timeStr}:00.000Z`);
    // };

    // Validate and fetch roles only if provided
    let roleData: Array<{ id: number }> = [];
    if (roles !== undefined && roles.length > 0) {
      roleData = await prisma.roles.findMany({
        where: {
          id: { in: roles },
          is_deleted: false,
          organization_id: organization_id,
          is_active: true,
        },
        select: {
          id: true,
        },
      });

      for (const role of roles) {
        if (!roleData.some(r => r.id === role)) {
          throw new Error(`Invalid role provided`);
        }
      }
    }

    const existingBusinessUnit = await prisma.business_unit.findFirst({
      where: {
        id: id,
        is_deleted: false,
      },
    });

    if (!existingBusinessUnit) {
      throw new Error('Business unit not found');
    }

    // Validate capacity fields if provided
    const finalCapacityType = capacity_type ?? existingBusinessUnit.capacity_type;
    const finalCumulativeCapacity =
      cumulative_capacity !== undefined
        ? cumulative_capacity
        : existingBusinessUnit.cumulative_capacity;

    if (cumulative_capacity !== undefined && cumulative_capacity < 0) {
      throw new Error('Cumulative capacity must be a non-negative number');
    }

    // Validate ticket classes if provided
    if (classes && classes.length > 0) {
      const ticketClassIds = classes
        .map(c => c.ticket_class_id)
        .filter((id): id is number => id !== undefined);
      const ticketClasses = await prisma.ticket_class.findMany({
        where: {
          id: { in: ticketClassIds },
          organization_id: organization_id,
          is_deleted: false,
        },
        select: {
          id: true,
        },
      });

      for (const classItem of classes) {
        if (
          classItem.ticket_class_id &&
          !ticketClasses.some(tc => tc.id === classItem.ticket_class_id)
        ) {
          throw new Error(`Invalid ticket class provided`);
        }

        if (
          finalCapacityType === 'FIXED' &&
          classItem.ticket_class_id &&
          classItem.fixed_capacity === undefined
        ) {
          throw new Error(
            `Fixed capacity is required for ticket class when capacity type is FIXED`,
          );
        }

        if (
          classItem.fixed_capacity !== undefined &&
          (classItem.fixed_capacity < 0 || classItem.fixed_capacity > finalCumulativeCapacity)
        ) {
          throw new Error(
            `Fixed capacity for ticket class must be between 0 and cumulative capacity`,
          );
        }
      }
    }

    const nextCode = code ?? existingBusinessUnit.code ?? undefined;

    // Combined duplication check for name and code
    if (
      (name && name !== existingBusinessUnit.name) ||
      (nextCode && nextCode !== existingBusinessUnit.code)
    ) {
      const duplicate = await prisma.business_unit.findFirst({
        where: {
          id: { not: id },
          organization_id: organization_id,
          OR: [
            name && name !== existingBusinessUnit.name ? { name } : undefined,
            nextCode && nextCode !== existingBusinessUnit.code ? { code: nextCode } : undefined,
          ].filter(Boolean) as any, // Ensure only provided fields
          is_deleted: false,
        },
      });

      if (duplicate) {
        if (name && name !== existingBusinessUnit.name && duplicate.name === name) {
          throw new Error('Business unit with the same name already exists for this organization');
        }
        if (nextCode && nextCode !== existingBusinessUnit.code && duplicate.code === nextCode) {
          throw new Error('Business unit with the same code already exists for this organization');
        }
      }
    }

    const updateData: any = {};

    if (name !== undefined) {
      updateData.name = name;
    }

    if (code !== undefined) {
      updateData.code = code ?? null;
    }

    if (description !== undefined) {
      updateData.description = description ?? null;
    }

    if (address_line1 !== undefined) {
      updateData.address_line1 = address_line1 ?? null;
    }

    if (city_id !== undefined) {
      updateData.city_id = city_id ?? null;
    }

    if (country_id !== undefined) {
      updateData.country_id = country_id ?? null;
    }

    if (timezone_id !== undefined) {
      updateData.timezone_id = timezone_id || null;
    }

    if (phone_primary !== undefined) {
      updateData.phone_primary = phone_primary ?? null;
    }

    if (phone_country_code !== undefined) {
      updateData.phone_country_code = phone_country_code ?? null;
    }

    if (has_course !== undefined) {
      updateData.has_course = has_course;
    }

    if (has_cashcard !== undefined) {
      updateData.has_cashcard = has_cashcard;
    }

    if (has_event !== undefined) {
      updateData.has_event = has_event;
    }

    if (is_paylater_allowed !== undefined) {
      updateData.is_paylater_allowed = is_paylater_allowed;
    }

    if (paymentlink_expire_in_hours !== undefined) {
      updateData.paymentlink_expire_in_hours = paymentlink_expire_in_hours;
    }

    if (allow_product_grouping !== undefined) {
      updateData.allow_product_grouping = allow_product_grouping;
    }

    if (interval !== undefined) {
      updateData.interval = interval;
    }

    if (opening_hours !== undefined) {
      updateData.opening_hours = timeStringToDate(opening_hours) ?? null;
    }

    if (closing_hours !== undefined) {
      updateData.closing_hours = timeStringToDate(closing_hours) ?? null;
    }

    if (is_franchise !== undefined) {
      updateData.is_franchise = is_franchise;
    }

    if (is_active !== undefined) {
      updateData.is_active = is_active;
    }

    if (logo_url !== undefined) {
      updateData.logo_url = logo_url ?? null;
    }

    if (registration_number !== undefined) {
      updateData.registration_number = registration_number ?? null;
    }

    if (email_primary !== undefined) {
      updateData.email_primary = email_primary ?? null;
    }

    if (capacity_type !== undefined) {
      updateData.capacity_type = capacity_type;
    }

    if (cumulative_capacity !== undefined) {
      updateData.cumulative_capacity = cumulative_capacity;
    }

    const updatedBusinessUnit = await prisma.business_unit.update({
      where: { id },
      data: updateData,
    });

    // Update roles only if provided
    if (roles !== undefined && roles.length > 0) {
      await prisma.business_unit_role_mapper.updateMany({
        where: {
          business_unit_id: id,
          organization_id: organization_id,
        },
        data: {
          is_active: false,
          is_deleted: true,
        },
      });

      for (const role of roleData) {
        await prisma.business_unit_role_mapper.upsert({
          where: {
            business_unit_id_organization_id_role_id: {
              business_unit_id: id,
              organization_id: organization_id,
              role_id: role.id,
            },
          },
          create: {
            business_unit_id: id,
            organization_id: organization_id,
            role_id: role.id,
            is_active: true,
            is_deleted: false,
          },
          update: {
            is_active: true,
            is_deleted: false,
          },
        });
      }
    }

    await prisma.business_unit_tax_type.deleteMany({
      where: {
        business_unit_id: id,
      },
    });

    if (tax_type_id && tax_type_id.length > 0) {
      await prisma.business_unit_tax_type.createMany({
        data: tax_type_id!.map((t: number) => ({
          business_unit_id: id,
          tax_type_id: t,
          is_active: true,
          is_deleted: false,
        })),
      });
    }

    if (instructor_roles !== undefined) {
      const existingInstructorRoles = await prisma.business_unit_instructor_roles.findMany({
        where: {
          business_unit_id: id,
        },
      });

      const existingRolesById = new Map(existingInstructorRoles.map(role => [role.id, role]));
      const incomingIds = instructor_roles
        .map(role => role.id)
        .filter((roleId): roleId is number => roleId !== undefined);

      for (const role of instructor_roles) {
        const normalizedName = role.name.trim();
        const normalizedDescription = role.description?.trim() || null;
        const isActive = role.is_active ?? true;

        if (role.id !== undefined) {
          if (!existingRolesById.has(role.id)) {
            throw new Error(`Invalid instructor role provided`);
          }

          await prisma.business_unit_instructor_roles.update({
            where: { id: role.id },
            data: {
              name: normalizedName,
              description: normalizedDescription,
              is_active: isActive,
              is_deleted: false,
            },
          });
        } else {
          await prisma.business_unit_instructor_roles.create({
            data: {
              business_unit_id: id,
              name: normalizedName,
              description: normalizedDescription,
              is_active: isActive,
              is_deleted: false,
            },
          });
        }
      }

      const rolesToDelete = existingInstructorRoles.filter(role => !incomingIds.includes(role.id));

      if (rolesToDelete.length > 0) {
        await prisma.business_unit_instructor_roles.updateMany({
          where: {
            id: { in: rolesToDelete.map(role => role.id) },
          },
          data: {
            is_deleted: true,
            is_active: false,
          },
        });
      }
    }

    // Handle venue capacities (classes)
    if (classes !== undefined) {
      // Get all existing venue capacities for this business unit (including deleted ones)
      const existingVenueCapacities = await prisma.venue_capacity.findMany({
        where: {
          business_unit_id: id,
          venue_type: 'BUSINESS_UNIT',
        },
      });

      const newTicketClassIds = classes
        .map(c => c.ticket_class_id)
        .filter((id): id is number => id !== undefined);

      // Update or create venue capacities for classes in the payload
      if (classes.length > 0) {
        for (const [index, classItem] of classes.entries()) {
          if (classItem.ticket_class_id) {
            const existing = existingVenueCapacities.find(
              vc => vc.ticket_class_id === classItem.ticket_class_id,
            );

            if (existing) {
              // Update existing record (restore if deleted)
              await prisma.venue_capacity.update({
                where: { id: existing.id },
                data: {
                  // Always normalize sort_order from current array index (1-based)
                  sort_order: index + 1,
                  fixed_capacity: classItem.fixed_capacity ?? null,
                  is_active: classItem.is_active ?? true,
                  is_deleted: false,
                },
              });
            } else {
              // Create new record
              await prisma.venue_capacity.create({
                data: {
                  venue_type: 'BUSINESS_UNIT',
                  business_unit_id: id,
                  ticket_class_id: classItem.ticket_class_id,
                  sort_order: index + 1,
                  fixed_capacity: classItem.fixed_capacity ?? null,
                  is_active: classItem.is_active ?? true,
                  is_deleted: false,
                },
              });
            }
          }
        }
      }

      // Soft delete venue capacities that are not in the new classes list
      const toDelete = existingVenueCapacities.filter(
        vc => !newTicketClassIds.includes(vc.ticket_class_id),
      );

      if (toDelete.length > 0) {
        await prisma.venue_capacity.updateMany({
          where: {
            id: { in: toDelete.map(vc => vc.id) },
          },
          data: {
            is_deleted: true,
            is_active: false,
          },
        });
      }
    }

    // Update schedule capacity records if capacity was changed
    if (capacity_type !== undefined || cumulative_capacity !== undefined || classes !== undefined) {
      try {
        await updateScheduleCapacityRecords({ businessUnitId: id });
      } catch (error) {
        console.error('Error updating schedule capacity records:', error);
        // Don't throw - log error but don't fail the update
      }
    }

    const { is_deleted, ...businessUnitResponse } = updatedBusinessUnit;

    return businessUnitResponse;
  }

  async deleteBusinessUnit(id: number) {
    const existingBusinessUnit = await prisma.business_unit.findFirst({
      where: { id: id, is_deleted: false },
    });

    if (!existingBusinessUnit) {
      throw new Error('Business unit not found');
    }

    const deletedBusinessUnit = await prisma.business_unit.update({
      where: { id: id },
      data: { is_deleted: true, is_active: false },
    });

    const { is_deleted, ...businessUnitResponse } = deletedBusinessUnit;

    return businessUnitResponse;
  }

  async deleteBusinessUnitBulk(ids: number[]) {
    if (!ids.length) {
      return { count: 0 };
    }

    const existing = await prisma.business_unit.findMany({
      where: {
        id: { in: ids },
        is_deleted: false,
      },
      select: { id: true },
    });

    const existingIds = existing.map((bu) => bu.id);
    let count = 0;

    for (const row of existing) {
      await prisma.business_unit.update({
        where: { id: row.id },
        data: { is_deleted: true, is_active: false },
      });
      count += 1;
    }

    return { count, deletedIds: existingIds };
  }
}
