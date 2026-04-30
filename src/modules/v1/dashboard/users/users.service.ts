import { Prisma } from '@prisma/client';
import {
  CreateUserPayload,
  UpdateUserPayload,
  GetBookmarkResponse,
  UpdateBookmarkPayload,
  CreateInstructorEducationPayload,
  CreateInstructorCertificationPayload,
  CreateInstructorWorkExperiencePayload,
} from './users.types';
import { prisma } from '@/config/prisma';
import bcrypt from 'bcryptjs';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { isBusinessUnitUser, isLocationUser, isSubLocationUser } from '@/utils/commonFunctions';
import moment from 'moment';

export class UsersService {
  userWithoutPassword = {
    id: true,
    username: true,
    email: true,
    mobile: true,
    first_name: true,
    last_name: true,
    date_of_birth: true,
    date_of_joining: true,
    organization_id: true,
    is_active: true,
    is_verified: true,
    is_instructor: true,
    is_pos_user: true,
    is_supervisor: true,
    created_at: true,
    updated_at: true,
    gender_id: true,
    employment_typeId: true,
    designation_id: true,
    meta: true,
    role: {
      select: {
        id: true,
        name: true,
      },
    },
    role_id: true,
    userExpertiseMappers: {
      select: {
        expertise: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
    },
    // instructor fields
    business_unit_id: true,
    phone: true,
    bio: true,
    image_url: true,
    location: true,
    linkedin_url: true,
    twitter_url: true,
    github_url: true,
    website_url: true,
    years_experience: true,
    languages: true,
    sort_order_skills: true,
    sort_order_education: true,
    sort_order_certifications: true,
    sort_order_work_experience: true,
    shift_start_time: true,
    shift_end_time: true,
  };

  async getAllUsers(query: any, user: AuthenticatedRequest['user']) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { where, orderBy } = buildPrismaQuery({
      query,
      searchFields: [
        { field: 'username' },
        { field: 'email' },
        { field: 'mobile' },
        { field: 'first_name' },
        { field: 'last_name' },
      ],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'organization_id', field: 'organization_id', type: 'number' },
        { key: 'created_at_min', field: 'created_at', type: 'date' },
        { key: 'created_at_max', field: 'created_at', type: 'date' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'username', field: 'username' },
        { key: 'email', field: 'email' },
        { key: 'mobile', field: 'mobile' },
        { key: 'first_name', field: 'first_name' },
        { key: 'last_name', field: 'last_name' },
        { key: 'mobile', field: 'mobile' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.users,
    });

    if (query.is_all === true || query.is_all === 'true') {
      where.AND.push({ is_active: true });
    }

    const isLimited = query.is_limited === 'true' || query.is_limited === true;
    const selectFields = isLimited
      ? {
          id: true,
          username: true,
        }
      : this.userWithoutPassword;

    const { business_unit, location, sub_location } = user.data_scope;

    const whereClause: any = {
      ...where,
      id: {
        not: user.id,
      },
      ...(isBusinessUnitUser(user.data_scope)
        ? {
            userBusinessUnitMaps: {
              some: {
                business_unit_id: { in: business_unit },
              },
            },
          }
        : {}),
      ...(isLocationUser(user.data_scope)
        ? {
            userLocationMaps: {
              some: {
                location_id: { in: location },
              },
            },
          }
        : {}),
      ...(isSubLocationUser(user.data_scope)
        ? {
            userSubLocationMaps: {
              some: {
                sub_location_id: { in: sub_location },
              },
            },
          }
        : {}),
    };

    const [users, total] = await Promise.all([
      prisma.users.findMany({
        skip,
        take,
        where: whereClause,
        orderBy,
        select: selectFields,
      }),
      prisma.users.count({ where: whereClause }),
    ]);

    const safeUsers = await Promise.all(
      users.map(async (u: any) => {
        const { password_hash, meta, employment_typeId, designation_id, ...rest } = u;

        // Extract fields from meta JSON
        const metaData = (meta as Record<string, any>) || {};
        const employee_id = metaData['employee_id'] || null;
        const department = metaData['department'] || null;
        const address = metaData['address'] || null;
        const city_id = metaData['city_id'] || null;
        const country_id = metaData['country_id'] || null;
        const mobile_country_code = metaData['mobile_country_code'] || null;

        // Get designation name if designation_id exists
        let designation = null;
        if (designation_id) {
          const designationData = await prisma.designation.findUnique({
            where: { id: designation_id },
            select: { name: true },
          });
          designation = designationData?.name || null;
        }

        return {
          ...rest,
          // Map camelCase to snake_case for frontend compatibility
          employment_type_id: employment_typeId || null,
          role_name:
            typeof rest?.role?.name === 'string' && rest.role.name.trim()
              ? rest.role.name.trim()
              : null,
          // Add extracted fields from meta
          employee_id,
          department,
          address,
          city_id,
          country_id,
          mobile_country_code,
          designation,
        };
      }),
    );

    const dataToSend = {
      pageHeader: {
        title: 'Users',
        key: 'users',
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
          key: 'username',
          title: 'Username',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'email',
          title: 'Email',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'mobile',
          title: 'Mobile',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'first_name',
          title: 'First Name',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'last_name',
          title: 'Last Name',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'role_name',
          title: 'Role',
          type: 'text',
          width: 150,
          sortable: false,
        },
        {
          key: 'designation',
          title: 'Designation',
          type: 'text',
          width: 150,
          sortable: false,
        },
        {
          key: 'is_active',
          title: 'Active',
          type: 'boolean',
          width: 150,
          sortable: true,
        },
        {
          key: 'created_at',
          title: 'Created At',
          type: 'date',
          width: 150,
          sortable: true,
        },
        {
          key: 'updated_at',
          title: 'Updated At',
          type: 'date',
          width: 150,
          sortable: true,
        },
      ],
      data: safeUsers,
    };

    return { users: dataToSend, total };
  }

  /** Active users whose role name is Organiser (case-insensitive), for event product dropdowns. */
  async getOrganisersForSelect(user: AuthenticatedRequest['user']) {
    const organizationId = user.organization.id;
    const { business_unit, location, sub_location } = user.data_scope;

    const whereClause: Prisma.usersWhereInput = {
      organization_id: organizationId,
      is_deleted: false,
      is_active: true,
      role: {
        is: {
          name: { equals: 'organiser', mode: 'insensitive' },
          organization_id: organizationId,
          is_deleted: false,
          is_active: true,
        },
      },
      ...(isBusinessUnitUser(user.data_scope)
        ? {
            userBusinessUnitMaps: {
              some: {
                business_unit_id: { in: business_unit },
              },
            },
          }
        : {}),
      ...(isLocationUser(user.data_scope)
        ? {
            userLocationMaps: {
              some: {
                location_id: { in: location },
              },
            },
          }
        : {}),
      ...(isSubLocationUser(user.data_scope)
        ? {
            userSubLocationMaps: {
              some: {
                sub_location_id: { in: sub_location },
              },
            },
          }
        : {}),
    };

    const rows = await prisma.users.findMany({
      where: whereClause,
      select: {
        id: true,
        username: true,
        first_name: true,
        last_name: true,
        email: true,
      },
      orderBy: [{ first_name: 'asc' }, { last_name: 'asc' }, { username: 'asc' }],
    });

    return rows.map(r => {
      const name =
        [r.first_name, r.last_name].filter(Boolean).join(' ').trim() ||
        r.username.trim() ||
        `User #${r.id}`;
      return { id: r.id, name, username: r.username, email: r.email };
    });
  }

  async getUserById(id: number) {
    const userData = await prisma.users.findFirst({
      where: { id, is_deleted: false },
      select: {
        ...this.userWithoutPassword,
        userBusinessUnitMaps: {
          select: {
            id: true,
            business_unit_id: true,
            userLocationMaps: {
              select: {
                id: true,
                location_id: true,
                userSubLocationMaps: {
                  select: {
                    sub_location_id: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!userData) {
      throw new Error('User was not found');
    }

    // Build data_scope array from hierarchical mappings
    const data_scope: {
      business_unit: number;
      location: number | null;
      sub_location: number | null;
    }[] = [];

    for (const buMap of userData.userBusinessUnitMaps) {
      if (buMap.userLocationMaps.length === 0) {
        // Business unit without locations
        data_scope.push({
          business_unit: buMap.business_unit_id,
          location: null,
          sub_location: null,
        });
      } else {
        for (const locMap of buMap.userLocationMaps) {
          if (locMap.userSubLocationMaps.length === 0) {
            // Location without sub-locations
            data_scope.push({
              business_unit: buMap.business_unit_id,
              location: locMap.location_id,
              sub_location: null,
            });
          } else {
            // Location with sub-locations
            for (const subLocMap of locMap.userSubLocationMaps) {
              data_scope.push({
                business_unit: buMap.business_unit_id,
                location: locMap.location_id,
                sub_location: subLocMap.sub_location_id,
              });
            }
          }
        }
      }
    }

    // Remove nested mapping properties and add data_scope
    const { userBusinessUnitMaps, userExpertiseMappers, ...userWithoutMaps } = userData;

    // Extract fields from meta JSON
    const meta = (userData.meta as Record<string, any>) || {};
    const employee_id = meta['employee_id'] || null;
    const department = meta['department'] || null;
    const address = meta['address'] || null;
    const city_id = meta['city_id'] || null;
    const country_id = meta['country_id'] || null;
    const mobile_country_code = meta['mobile_country_code'] || null;

    // Get designation name if designation_id exists
    let designation = null;
    if (userData.designation_id) {
      const designationData = await prisma.designation.findUnique({
        where: { id: userData.designation_id },
        select: { name: true },
      });
      designation = designationData?.name || null;
    }

    // Query instructor relations separately with proper filtering
    const [
      instructorSkills,
      instructorEducations,
      instructorCertifications,
      instructorWorkExperiences,
    ] = await Promise.all([
      prisma.instructor_skills.findMany({
        where: { user_id: id, is_deleted: false },
        orderBy: { sort_order: 'asc' },
        select: {
          id: true,
          name: true,
          description: true,
          level: true,
          sort_order: true,
          is_active: true,
          created_at: true,
          updated_at: true,
        },
      }),
      prisma.instructor_education.findMany({
        where: { user_id: id, is_deleted: false },
        orderBy: { sort_order: 'asc' },
        select: {
          id: true,
          school_name: true,
          degree: true,
          field_of_study: true,
          start_date: true,
          end_date: true,
          sort_order: true,
          is_active: true,
          created_at: true,
          updated_at: true,
        },
      }),
      prisma.instructor_certifications.findMany({
        where: { user_id: id, is_deleted: false },
        orderBy: { sort_order: 'asc' },
        select: {
          id: true,
          name: true,
          description: true,
          url: true,
          expiration_date: true,
          issue_date: true,
          sort_order: true,
          is_active: true,
          created_at: true,
          updated_at: true,
        },
      }),
      prisma.instructor_work_experience.findMany({
        where: { user_id: id, is_deleted: false },
        orderBy: { sort_order: 'asc' },
        select: {
          id: true,
          company_name: true,
          position: true,
          start_date: true,
          end_date: true,
          description: true,
          sort_order: true,
          is_active: true,
          created_at: true,
          updated_at: true,
        },
      }),
    ]);

    // Helper function to convert DateTime to "HH:MM" format
    const formatDateTimeToTime = (dateTime: Date | null | undefined): string | null => {
      if (!dateTime) return null;
      try {
        const momentDate = moment(dateTime);
        return momentDate.isValid() ? momentDate.format('HH:mm') : null;
      } catch {
        return null;
      }
    };

    const user = {
      ...userWithoutMaps,
      // Map camelCase to snake_case for frontend compatibility
      employment_type_id: userData.employment_typeId || null,
      // Add extracted fields from meta
      employee_id,
      department,
      address,
      city_id,
      country_id,
      mobile_country_code,
      designation,
      data_scope,
      expertise: userExpertiseMappers.map(expertise => ({
        id: expertise.expertise.id,
        name: expertise.expertise.name,
        slug: expertise.expertise.slug,
      })),
      // Add instructor-related data
      instructor_business_unit_id: userData.business_unit_id,
      // Convert DateTime to "HH:MM" format for shift times
      shift_start_time: formatDateTimeToTime(userData.shift_start_time),
      shift_end_time: formatDateTimeToTime(userData.shift_end_time),
      instructor_skills: instructorSkills,
      instructor_educations: instructorEducations,
      instructor_certifications: instructorCertifications,
      instructor_work_experiences: instructorWorkExperiences,
    };

    return user;
  }

  async createUser(payload: CreateUserPayload, organization_id: number) {
    if (!organization_id) {
      throw new Error('No organization is assigned to the user');
    }

    const {
      role_id,
      username,
      email,
      mobile,
      mobile_country_code,
      first_name,
      last_name,
      date_of_birth,
      date_of_joining,
      password,
      password_confirm,
      is_verified,
      is_active,
      is_instructor,
      is_pos_user,
      is_supervisor,
      gender_id,
      employment_type_id,
      designation,
      employee_id,
      department,
      address,
      city_id,
      country_id,
      meta,
      data_scope,
      expertise,
      // instructor fields
      instructor_business_unit_id,
      instructor_skills,
      instructor_educations,
      instructor_certifications,
      instructor_work_experiences,
      phone,
      bio,
      image_url,
      location,
      linkedin_url,
      twitter_url,
      github_url,
      website_url,
      years_experience,
      languages,
      sort_order_skills,
      sort_order_education,
      sort_order_certifications,
      sort_order_work_experience,
      shift_start_time,
      shift_end_time,
    } = payload;

    if (password !== password_confirm) {
      throw new Error('Password and confirmation do not match');
    }

    const existingUser = await prisma.users.findFirst({
      where: {
        username,
        organization_id,
        is_deleted: false,
      },
    });

    if (existingUser) {
      throw new Error('A user with this username already exists');
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Build meta object with fields that don't exist in schema
    const metaData: Record<string, any> = meta ? { ...meta } : {};
    if (employee_id !== undefined) metaData['employee_id'] = employee_id || null;
    if (department !== undefined) metaData['department'] = department || null;
    if (address !== undefined) metaData['address'] = address || null;
    if (city_id !== undefined) metaData['city_id'] = city_id || null;
    if (country_id !== undefined) metaData['country_id'] = country_id || null;
    if (mobile_country_code !== undefined)
      metaData['mobile_country_code'] = mobile_country_code || null;

    const createData: any = {
      organization_id: organization_id,
      role_id,
      username,
      email,
      mobile,
      first_name,
      last_name,
      password_hash: hashedPassword,
      is_verified: is_verified ?? false,
      is_active: is_active ?? true,
      is_instructor: is_instructor ?? false,
      is_pos_user: is_pos_user ?? false,
      is_supervisor: is_supervisor ?? false,
    };

    if (gender_id !== undefined) {
      createData.gender_id = gender_id || null;
    }

    if (employment_type_id !== undefined) {
      createData.employment_typeId = employment_type_id || null;
    }

    if (date_of_birth !== undefined) {
      createData.date_of_birth = date_of_birth ? new Date(date_of_birth) : null;
    }

    if (date_of_joining !== undefined) {
      createData.date_of_joining = date_of_joining ? new Date(date_of_joining) : null;
    }

    // Helper function to convert "HH:MM" time string to DateTime
    const convertTimeToDateTime = (timeString: string | null | undefined): Date | null => {
      if (!timeString) return null;
      try {
        // If it's already a DateTime string, parse it with moment
        if (timeString.includes('T') || timeString.includes(' ')) {
          const parsed = moment(timeString);
          return parsed.isValid() ? parsed.toDate() : null;
        }
        // If it's in "HH:MM" format, combine with today's date using moment
        if (/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/.test(timeString)) {
          const parts = timeString.split(':');
          const hour = parts[0];
          const minute = parts[1];
          if (parts.length >= 2 && hour && minute) {
            const today = moment().startOf('day');
            const dateTime = today.hour(parseInt(hour, 10)).minute(parseInt(minute, 10)).second(0);
            return dateTime.isValid() ? dateTime.toDate() : null;
          }
        }
        return null;
      } catch {
        return null;
      }
    };

    // Set instructor fields
    if (is_instructor) {
      if (instructor_business_unit_id !== undefined) {
        createData.business_unit_id = instructor_business_unit_id || null;
      }
      if (shift_start_time !== undefined) {
        createData.shift_start_time = convertTimeToDateTime(shift_start_time);
      }
      if (shift_end_time !== undefined) {
        createData.shift_end_time = convertTimeToDateTime(shift_end_time);
      }
    } else {
      // Clear instructor-specific fields if not an instructor
      createData.business_unit_id = null;
      createData.shift_start_time = null;
      createData.shift_end_time = null;
    }
    if (phone !== undefined) {
      createData.phone = phone || null;
    }
    if (bio !== undefined) {
      createData.bio = bio || null;
    }
    if (image_url !== undefined) {
      createData.image_url = image_url || null;
    }
    if (location !== undefined) {
      createData.location = location || null;
    }
    if (linkedin_url !== undefined) {
      createData.linkedin_url = linkedin_url || null;
    }
    if (twitter_url !== undefined) {
      createData.twitter_url = twitter_url || null;
    }
    if (github_url !== undefined) {
      createData.github_url = github_url || null;
    }
    if (website_url !== undefined) {
      createData.website_url = website_url || null;
    }
    if (years_experience !== undefined) {
      createData.years_experience = years_experience || null;
    }
    if (languages !== undefined) {
      createData.languages = languages || [];
    }
    if (sort_order_skills !== undefined) {
      createData.sort_order_skills = sort_order_skills ?? null;
    }
    if (sort_order_education !== undefined) {
      createData.sort_order_education = sort_order_education ?? null;
    }
    if (sort_order_certifications !== undefined) {
      createData.sort_order_certifications = sort_order_certifications ?? null;
    }
    if (sort_order_work_experience !== undefined) {
      createData.sort_order_work_experience = sort_order_work_experience ?? null;
    }

    // Set meta with all additional fields
    createData.meta = Object.keys(metaData).length > 0 ? metaData : Prisma.JsonNull;

    const transaction = await prisma.$transaction(async tx => {
      // Handle designation - find or create designation and use its ID
      if (designation !== undefined && designation) {
        const designationData = await tx.designation.findFirst({
          where: {
            name: designation.trim(),
            organization_id,
            is_deleted: false,
          },
        });

        if (designationData) {
          createData.designation_id = designationData.id;
        } else {
          // Create new designation if it doesn't exist
          const newDesignation = await tx.designation.create({
            data: {
              name: designation.trim(),
              organization_id,
            },
          });
          createData.designation_id = newDesignation.id;
        }
      }

      const newUser = await tx.users.create({
        data: createData,
        select: this.userWithoutPassword,
      });

      if (expertise?.length) {
        for (const exp of expertise) {
          const expSlug = exp.trim().toLowerCase().replaceAll(' ', '-');

          const updatedExpertise = await tx.expertise.upsert({
            where: {
              slug: expSlug,
            },
            create: {
              name: exp,
              slug: expSlug,
            },
            update: {
              name: exp,
              slug: expSlug,
            },
          });

          await tx.user_expertise_mapper.upsert({
            where: {
              user_id_expertise_id_is_deleted: {
                user_id: newUser.id,
                expertise_id: updatedExpertise.id,
                is_deleted: false,
              },
            },
            create: {
              user_id: newUser.id,
              expertise_id: updatedExpertise.id,
            },
            update: {},
          });
        }
      }

      if (data_scope?.length) {
        for (const scope of data_scope) {
          if (!scope.business_unit) continue;

          const buMap = await tx.user_business_unit_map.create({
            data: {
              user_id: newUser.id,
              organization_id,
              business_unit_id: scope.business_unit,
            },
          });

          if (!scope.location) continue;

          const locMap = await tx.user_location_map.create({
            data: {
              user_id: newUser.id,
              bu_map_id: buMap.id,
              location_id: scope.location,
            },
          });

          if (scope.sub_location) {
            await tx.user_sub_location_map.create({
              data: {
                user_id: newUser.id,
                loc_map_id: locMap.id,
                sub_location_id: scope.sub_location,
              },
            });
          }
        }
      }

      // Handle instructor skills
      if (instructor_skills?.length) {
        for (const skill of instructor_skills) {
          await tx.instructor_skills.create({
            data: {
              user_id: newUser.id,
              name: skill.name,
              description: skill.description || null,
              level: skill.level || null,
              sort_order: skill.sort_order !== undefined ? skill.sort_order : 0,
            },
          });
        }
      }

      // Handle instructor educations
      if (instructor_educations?.length) {
        for (const education of instructor_educations) {
          await tx.instructor_education.create({
            data: {
              user_id: newUser.id,
              school_name: education.school_name,
              degree: education.degree || null,
              field_of_study: education.field_of_study || null,
              start_date: education.start_date ? new Date(education.start_date) : null,
              end_date: education.end_date ? new Date(education.end_date) : null,
              sort_order: education.sort_order !== undefined ? education.sort_order : 0,
            },
          });
        }
      }

      // Handle instructor certifications
      if (instructor_certifications?.length) {
        for (const certification of instructor_certifications) {
          await tx.instructor_certifications.create({
            data: {
              user_id: newUser.id,
              name: certification.name,
              description: certification.description || null,
              url: certification.url || null,
              expiration_date: certification.expiration_date
                ? new Date(certification.expiration_date)
                : null,
              issue_date: certification.issue_date ? new Date(certification.issue_date) : null,
              sort_order: certification.sort_order !== undefined ? certification.sort_order : 0,
            },
          });
        }
      }

      // Handle instructor work experiences
      if (instructor_work_experiences?.length) {
        for (const workExp of instructor_work_experiences) {
          await tx.instructor_work_experience.create({
            data: {
              user_id: newUser.id,
              company_name: workExp.company_name,
              position: workExp.position || null,
              start_date: workExp.start_date ? new Date(workExp.start_date) : null,
              end_date: workExp.end_date ? new Date(workExp.end_date) : null,
              description: workExp.description || [],
              sort_order: workExp.sort_order !== undefined ? workExp.sort_order : 0,
            },
          });
        }
      }

      return newUser;
    });

    return transaction;
  }

  async updateUser(id: number, payload: UpdateUserPayload, organization_id: number) {
    if (!organization_id) {
      throw new Error('No organization is assigned to the user');
    }

    const {
      password,
      password_confirm,
      role_id,
      username,
      email,
      mobile,
      mobile_country_code,
      first_name,
      last_name,
      date_of_birth,
      date_of_joining,
      is_verified,
      is_active,
      is_instructor,
      is_pos_user,
      is_supervisor,
      gender_id,
      employment_type_id,
      designation,
      employee_id,
      department,
      address,
      city_id,
      country_id,
      meta,
      expertise,
      data_scope,
      // instructor fields
      instructor_business_unit_id,
      instructor_skills,
      instructor_educations,
      instructor_certifications,
      instructor_work_experiences,
      phone,
      bio,
      image_url,
      location,
      linkedin_url,
      twitter_url,
      github_url,
      website_url,
      years_experience,
      languages,
      sort_order_skills,
      sort_order_education,
      sort_order_certifications,
      sort_order_work_experience,
      shift_start_time,
      shift_end_time,
    } = payload;

    console.log('data_scope333', password, payload);

    if (password !== undefined && password !== password_confirm) {
      throw new Error('Password and confirmation do not match');
    }

    const existingUser = await prisma.users.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingUser) {
      throw new Error('User was not found');
    }

    if (username && username !== existingUser.username) {
      const duplicateUsername = await prisma.users.findFirst({
        where: {
          id: { not: id },
          username,
          is_deleted: false,
        },
      });

      if (duplicateUsername) {
        throw new Error('A user with this username already exists');
      }
    }

    const updateData: any = {};

    if (role_id !== undefined) {
      updateData.role_id = role_id;
    }

    if (username !== undefined) {
      updateData.username = username;
    }

    if (email !== undefined) {
      updateData.email = email;
    }

    if (mobile !== undefined) {
      updateData.mobile = mobile;
    }

    if (first_name !== undefined) {
      updateData.first_name = first_name;
    }

    if (last_name !== undefined) {
      updateData.last_name = last_name;
    }

    if (date_of_birth !== undefined) {
      updateData.date_of_birth = date_of_birth ? new Date(date_of_birth) : null;
    }

    if (date_of_joining !== undefined) {
      updateData.date_of_joining = date_of_joining ? new Date(date_of_joining) : null;
    }

    if (password !== undefined) {
      updateData.password_hash = await bcrypt.hash(password, 10);
    }

    if (is_verified !== undefined) {
      updateData.is_verified = is_verified;
    }

    if (is_active !== undefined) {
      updateData.is_active = is_active;
    }

    if (is_instructor !== undefined) {
      updateData.is_instructor = is_instructor;
    }

    if (is_pos_user !== undefined) {
      updateData.is_pos_user = is_pos_user;
    }

    if (is_supervisor !== undefined) {
      updateData.is_supervisor = is_supervisor;
    }

    if (gender_id !== undefined) {
      updateData.gender_id = gender_id || null;
    }

    if (employment_type_id !== undefined) {
      updateData.employment_typeId = employment_type_id || null;
    }

    // Helper function to convert "HH:MM" time string to DateTime
    const convertTimeToDateTime = (timeString: string | null | undefined): Date | null => {
      if (!timeString) return null;
      try {
        // If it's already a DateTime string, parse it with moment
        if (timeString.includes('T') || timeString.includes(' ')) {
          const parsed = moment(timeString);
          return parsed.isValid() ? parsed.toDate() : null;
        }
        // If it's in "HH:MM" format, combine with today's date using moment
        if (/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/.test(timeString)) {
          const parts = timeString.split(':');
          const hour = parts[0];
          const minute = parts[1];
          if (parts.length >= 2 && hour && minute) {
            const today = moment().startOf('day');
            const dateTime = today.hour(parseInt(hour, 10)).minute(parseInt(minute, 10)).second(0);
            return dateTime.isValid() ? dateTime.toDate() : null;
          }
        }
        return null;
      } catch {
        return null;
      }
    };

    // Set instructor fields - only save business_unit_id, shift_start_time, shift_end_time when is_instructor is true
    const targetIsInstructor = is_instructor !== undefined ? is_instructor : existingUser.is_instructor;
    if (targetIsInstructor) {
      if (instructor_business_unit_id !== undefined) {
        updateData.business_unit_id = instructor_business_unit_id || null;
      }
      if (shift_start_time !== undefined) {
        updateData.shift_start_time = convertTimeToDateTime(shift_start_time);
      }
      if (shift_end_time !== undefined) {
        updateData.shift_end_time = convertTimeToDateTime(shift_end_time);
      }
    } else {
      // Clear instructor-specific fields if not an instructor
      if (is_instructor !== undefined) {
        updateData.business_unit_id = null;
        updateData.shift_start_time = null;
        updateData.shift_end_time = null;
      }
    }
    if (phone !== undefined) {
      updateData.phone = phone || null;
    }
    if (bio !== undefined) {
      updateData.bio = bio || null;
    }
    if (image_url !== undefined) {
      updateData.image_url = image_url || null;
    }
    if (location !== undefined) {
      updateData.location = location || null;
    }
    if (linkedin_url !== undefined) {
      updateData.linkedin_url = linkedin_url || null;
    }
    if (twitter_url !== undefined) {
      updateData.twitter_url = twitter_url || null;
    }
    if (github_url !== undefined) {
      updateData.github_url = github_url || null;
    }
    if (website_url !== undefined) {
      updateData.website_url = website_url || null;
    }
    if (years_experience !== undefined) {
      updateData.years_experience = years_experience || null;
    }
    if (languages !== undefined) {
      updateData.languages = languages || [];
    }
    if (sort_order_skills !== undefined) {
      updateData.sort_order_skills = sort_order_skills ?? null;
    }
    if (sort_order_education !== undefined) {
      updateData.sort_order_education = sort_order_education ?? null;
    }
    if (sort_order_certifications !== undefined) {
      updateData.sort_order_certifications = sort_order_certifications ?? null;
    }
    if (sort_order_work_experience !== undefined) {
      updateData.sort_order_work_experience = sort_order_work_experience ?? null;
    }

    // Build meta object - merge existing meta with new fields
    const existingMeta = (existingUser.meta as Record<string, any>) || {};
    const metaData: Record<string, any> = { ...existingMeta };

    // Update meta fields if provided
    if (employee_id !== undefined) metaData['employee_id'] = employee_id || null;
    if (department !== undefined) metaData['department'] = department || null;
    if (address !== undefined) metaData['address'] = address || null;
    if (city_id !== undefined) metaData['city_id'] = city_id || null;
    if (country_id !== undefined) metaData['country_id'] = country_id || null;
    if (mobile_country_code !== undefined)
      metaData['mobile_country_code'] = mobile_country_code || null;

    // If meta was explicitly provided, merge it (meta takes precedence)
    if (meta !== undefined) {
      Object.assign(metaData, meta || {});
    }

    updateData.meta = Object.keys(metaData).length > 0 ? metaData : Prisma.JsonNull;

    // Use transaction to handle data_scope updates atomically
    const transaction = await prisma.$transaction(async tx => {
      // Handle designation - find or create designation and use its ID
      if (designation !== undefined) {
        if (designation) {
          const designationData = await tx.designation.findFirst({
            where: {
              name: designation.trim(),
              organization_id,
              is_deleted: false,
            },
          });

          if (designationData) {
            updateData.designation_id = designationData.id;
          } else {
            // Create new designation if it doesn't exist
            const newDesignation = await tx.designation.create({
              data: {
                name: designation.trim(),
                organization_id,
              },
            });
            updateData.designation_id = newDesignation.id;
          }
        } else {
          // If designation is empty string, set to null
          updateData.designation_id = null;
        }
      }

      // Update user basic information
      const updatedUser = await tx.users.update({
        where: { id },
        data: updateData,
        select: this.userWithoutPassword,
      });

      console.log('data_scope222', data_scope);

      if (expertise) {
        const uniqueExpertise = [...new Set(expertise)];

        await tx.user_expertise_mapper.updateMany({
          where: {
            user_id: id,
            expertise: {
              slug: {
                notIn: uniqueExpertise.map(exp => exp.trim().toLowerCase().replaceAll(' ', '-')),
              },
            },
          },
          data: { is_deleted: true },
        });

        for (const exp of uniqueExpertise) {
          const expSlug = exp.trim().toLowerCase().replaceAll(' ', '-');

          const updatedExpertise = await tx.expertise.upsert({
            where: { slug: expSlug },
            create: { name: exp, slug: expSlug },
            update: { name: exp },
          });

          await tx.user_expertise_mapper.upsert({
            where: {
              user_id_expertise_id_is_deleted: {
                user_id: id,
                expertise_id: updatedExpertise.id,
                is_deleted: false,
              },
            },
            create: {
              user_id: id,
              expertise_id: updatedExpertise.id,
            },
            update: {},
          });
        }
      }

      // Handle data_scope if provided (replaces business_unit_id logic)
      if (data_scope && data_scope.length > 0) {
        console.log('data_scope111', data_scope);
        // Delete all existing mappings for this user
        await tx.user_sub_location_map.deleteMany({
          where: { user_id: id },
        });

        await tx.user_location_map.deleteMany({
          where: { user_id: id },
        });

        await tx.user_business_unit_map.deleteMany({
          where: { user_id: id },
        });

        // Create new mappings based on data_scope
        if (data_scope?.length) {
          for (const scope of data_scope) {
            if (!scope.business_unit) continue;

            const buMap = await tx.user_business_unit_map.create({
              data: {
                user_id: id,
                organization_id,
                business_unit_id: scope.business_unit,
              },
            });

            if (!scope.location) continue;

            const locMap = await tx.user_location_map.create({
              data: {
                user_id: id,
                bu_map_id: buMap.id,
                location_id: scope.location,
              },
            });

            if (scope.sub_location) {
              await tx.user_sub_location_map.create({
                data: {
                  user_id: id,
                  loc_map_id: locMap.id,
                  sub_location_id: scope.sub_location,
                },
              });
            }
          }
        }
      }

      // Handle instructor skills - upsert or delete based on provided array
      if (instructor_skills !== undefined) {
        // Get existing skill IDs
        const existingSkillIds = (
          await tx.instructor_skills.findMany({
            where: { user_id: id, is_deleted: false },
            select: { id: true },
          })
        ).map(s => s.id);

        const providedSkillIds = instructor_skills.filter(s => s.id).map(s => s.id!);
        const idsToDelete = existingSkillIds.filter(id => !providedSkillIds.includes(id));

        // Soft delete skills not in the provided array
        if (idsToDelete.length > 0) {
          await tx.instructor_skills.updateMany({
            where: { id: { in: idsToDelete }, user_id: id },
            data: { is_deleted: true },
          });
        }

        // Upsert provided skills
        for (const skill of instructor_skills) {
          if (skill.id) {
            // Update existing skill
            const updateData: any = {};
            if (skill.name !== undefined) updateData.name = skill.name;
            if (skill.description !== undefined) updateData.description = skill.description;
            if (skill.level !== undefined) updateData.level = skill.level;
            if (skill.sort_order !== undefined) updateData.sort_order = skill.sort_order;
            if (skill.is_active !== undefined) updateData.is_active = skill.is_active;

            if (Object.keys(updateData).length > 0) {
              await tx.instructor_skills.update({
                where: { id: skill.id },
                data: updateData,
              });
            }
          } else {
            // Create new skill
            await tx.instructor_skills.create({
              data: {
                user_id: id,
                name: skill.name || '',
                description: skill.description || null,
                level: skill.level || null,
                sort_order: skill.sort_order !== undefined ? skill.sort_order : 0,
              },
            });
          }
        }
      }

      // Handle instructor educations
      if (instructor_educations !== undefined) {
        const existingEduIds = (
          await tx.instructor_education.findMany({
            where: { user_id: id, is_deleted: false },
            select: { id: true },
          })
        ).map(e => e.id);

        const providedEduIds = instructor_educations.filter(e => e.id).map(e => e.id!);
        const idsToDelete = existingEduIds.filter(id => !providedEduIds.includes(id));

        if (idsToDelete.length > 0) {
          await tx.instructor_education.updateMany({
            where: { id: { in: idsToDelete }, user_id: id },
            data: { is_deleted: true },
          });
        }

        for (const education of instructor_educations as (CreateInstructorEducationPayload & {
          id?: number;
          is_active?: boolean;
        })[]) {
          if (education.id) {
            const updateData: any = {};
            if (education.school_name !== undefined) updateData.school_name = education.school_name;
            if (education.degree !== undefined) updateData.degree = education.degree;
            if (education.field_of_study !== undefined)
              updateData.field_of_study = education.field_of_study;
            if (education.start_date !== undefined)
              updateData.start_date = education.start_date ? new Date(education.start_date) : null;
            if (education.end_date !== undefined)
              updateData.end_date = education.end_date ? new Date(education.end_date) : null;
            if (education.sort_order !== undefined) updateData.sort_order = education.sort_order;
            if (education.is_active !== undefined) updateData.is_active = education.is_active;

            if (Object.keys(updateData).length > 0) {
              await tx.instructor_education.update({
                where: { id: education.id },
                data: updateData,
              });
            }
          } else {
            await tx.instructor_education.create({
              data: {
                user_id: id,
                school_name: education.school_name,
                degree: education.degree || null,
                field_of_study: education.field_of_study || null,
                start_date: education.start_date ? new Date(education.start_date) : null,
                end_date: education.end_date ? new Date(education.end_date) : null,
                sort_order: education.sort_order !== undefined ? education.sort_order : 0,
              },
            });
          }
        }
      }

      // Handle instructor certifications
      if (instructor_certifications !== undefined) {
        const existingCertIds = (
          await tx.instructor_certifications.findMany({
            where: { user_id: id, is_deleted: false },
            select: { id: true },
          })
        ).map(c => c.id);

        const providedCertIds = instructor_certifications.filter(c => c.id).map(c => c.id!);
        const idsToDelete = existingCertIds.filter(id => !providedCertIds.includes(id));

        if (idsToDelete.length > 0) {
          await tx.instructor_certifications.updateMany({
            where: { id: { in: idsToDelete }, user_id: id },
            data: { is_deleted: true },
          });
        }

        for (const certification of instructor_certifications as (CreateInstructorCertificationPayload & {
          id?: number;
          is_active?: boolean;
        })[]) {
          if (certification.id) {
            const updateData: any = {};
            if (certification.name !== undefined) updateData.name = certification.name;
            if (certification.description !== undefined)
              updateData.description = certification.description;
            if (certification.url !== undefined) updateData.url = certification.url;
            if (certification.expiration_date !== undefined)
              updateData.expiration_date = certification.expiration_date
                ? new Date(certification.expiration_date)
                : null;
            if (certification.issue_date !== undefined)
              updateData.issue_date = certification.issue_date
                ? new Date(certification.issue_date)
                : null;
            if (certification.sort_order !== undefined)
              updateData.sort_order = certification.sort_order;
            if (certification.is_active !== undefined)
              updateData.is_active = certification.is_active;

            if (Object.keys(updateData).length > 0) {
              await tx.instructor_certifications.update({
                where: { id: certification.id },
                data: updateData,
              });
            }
          } else {
            await tx.instructor_certifications.create({
              data: {
                user_id: id,
                name: certification.name,
                description: certification.description || null,
                url: certification.url || null,
                expiration_date: certification.expiration_date
                  ? new Date(certification.expiration_date)
                  : null,
                issue_date: certification.issue_date ? new Date(certification.issue_date) : null,
                sort_order: certification.sort_order !== undefined ? certification.sort_order : 0,
              },
            });
          }
        }
      }

      // Handle instructor work experiences
      if (instructor_work_experiences !== undefined) {
        const existingWorkExpIds = (
          await tx.instructor_work_experience.findMany({
            where: { user_id: id, is_deleted: false },
            select: { id: true },
          })
        ).map(w => w.id);

        const providedWorkExpIds = instructor_work_experiences.filter(w => w.id).map(w => w.id!);
        const idsToDelete = existingWorkExpIds.filter(id => !providedWorkExpIds.includes(id));

        if (idsToDelete.length > 0) {
          await tx.instructor_work_experience.updateMany({
            where: { id: { in: idsToDelete }, user_id: id },
            data: { is_deleted: true },
          });
        }

        for (const workExp of instructor_work_experiences as (CreateInstructorWorkExperiencePayload & {
          id?: number;
          is_active?: boolean;
        })[]) {
          if (workExp.id) {
            const updateData: any = {};
            if (workExp.company_name !== undefined) updateData.company_name = workExp.company_name;
            if (workExp.position !== undefined) updateData.position = workExp.position;
            if (workExp.start_date !== undefined)
              updateData.start_date = workExp.start_date ? new Date(workExp.start_date) : null;
            if (workExp.end_date !== undefined)
              updateData.end_date = workExp.end_date ? new Date(workExp.end_date) : null;
            if (workExp.description !== undefined) updateData.description = workExp.description;
            if (workExp.sort_order !== undefined) updateData.sort_order = workExp.sort_order;
            if (workExp.is_active !== undefined) updateData.is_active = workExp.is_active;

            if (Object.keys(updateData).length > 0) {
              await tx.instructor_work_experience.update({
                where: { id: workExp.id },
                data: updateData,
              });
            }
          } else {
            await tx.instructor_work_experience.create({
              data: {
                user_id: id,
                company_name: workExp.company_name,
                position: workExp.position || null,
                start_date: workExp.start_date ? new Date(workExp.start_date) : null,
                end_date: workExp.end_date ? new Date(workExp.end_date) : null,
                description: workExp.description || [],
                sort_order: workExp.sort_order !== undefined ? workExp.sort_order : 0,
              },
            });
          }
        }
      }

      return updatedUser;
    });

    return transaction;
  }

  async deleteUser(id: number, organization_id: number) {
    if (!organization_id) {
      throw new Error('No organization is assigned to the user');
    }

    const existingUser = await prisma.users.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existingUser) {
      throw new Error('User was not found');
    }

    const deletedUser = await prisma.users.update({
      where: { id },
      data: { is_deleted: true, is_active: false, organization_id: organization_id },
    });

    const { password_hash, ...userResponse } = deletedUser;

    return userResponse;
  }

  async deleteUserBulk(ids: number[], organization_id: number) {
    if (!organization_id) {
      throw new Error('No organization is assigned to the user');
    }
    if (!ids.length) {
      return { count: 0 };
    }

    const existing = await prisma.users.findMany({
      where: {
        id: { in: ids },
        is_deleted: false,
        organization_id,
      },
      select: { id: true },
    });

    const existingIds = existing.map((u) => u.id);
    let count = 0;

    for (const row of existing) {
      await prisma.users.update({
        where: { id: row.id },
        data: { is_deleted: true, is_active: false, organization_id },
      });
      count += 1;
    }

    return { count, deletedIds: existingIds };
  }

  async getBookmark(userId: number): Promise<GetBookmarkResponse> {
    // Verify user exists and is active
    const user = await prisma.users.findFirst({
      where: {
        id: userId,
        is_deleted: false,
        is_active: true,
      },
    });

    if (!user) {
      throw new Error('User was not found');
    }

    // Get all bookmarks for the user, ordered by sort_order
    const bookmarks = await prisma.user_menu_bookmark.findMany({
      where: {
        user_id: userId,
      },
      orderBy: {
        sort_order: 'asc',
      },
      select: {
        menu_path: true,
      },
    });

    // Extract menu paths into an array (similar to localStorage format)
    const bookmarkPaths = bookmarks.map(bookmark => bookmark.menu_path);

    return {
      bookmarks: bookmarkPaths,
    };
  }

  async updateBookmark(
    userId: number,
    payload: UpdateBookmarkPayload,
  ): Promise<GetBookmarkResponse> {
    const { bookmarks } = payload;

    // Verify user exists and is active
    const user = await prisma.users.findFirst({
      where: {
        id: userId,
        is_deleted: false,
        is_active: true,
      },
    });

    if (!user) {
      throw new Error('User was not found');
    }

    // Use transaction to ensure atomicity
    await prisma.$transaction(async tx => {
      // Delete all existing bookmarks for the user
      await tx.user_menu_bookmark.deleteMany({
        where: {
          user_id: userId,
        },
      });

      // Remove duplicates while preserving order (similar to localStorage behavior)
      const uniqueBookmarks = Array.from(new Set(bookmarks));

      // Create new bookmarks with sort_order based on array index
      if (uniqueBookmarks.length > 0) {
        await tx.user_menu_bookmark.createMany({
          data: uniqueBookmarks.map((menuPath, index) => ({
            user_id: userId,
            menu_path: menuPath,
            sort_order: index,
          })),
        });
      }
    });

    // Return updated bookmarks
    return this.getBookmark(userId);
  }

  async resetUserPassword(id: number, password: string, organization_id: number) {
    // Verify user exists and belongs to the organization
    const user = await prisma.users.findFirst({
      where: {
        id,
        organization_id,
        is_deleted: false,
      },
    });

    if (!user) {
      throw new Error('User was not found');
    }

    // Hash the new password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Update user password
    await prisma.users.update({
      where: { id },
      data: {
        password_hash: hashedPassword,
      },
    });

    return { message: 'Password has been reset successfully' };
  }
}
