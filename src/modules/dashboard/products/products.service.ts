// import { Decimal } from '@prisma/client/runtime/client';
import { prisma } from '../../../config/prisma';
import {
  formatTimeToString,
  isBusinessUnitUser,
  isLocationUser,
  isOrganizationUser,
  isSubLocationUser,
} from '@/utils/commonFunctions';
import { CreateProductPayload, UpdateProductPayload } from './products.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

export class ProductService {
  async getAllProducts(query: any, user: AuthenticatedRequest['user']) {
    const { organization, business_unit, location, sub_location } = user.data_scope;
    // const { page, limit, search, sort, is_all, is_limited, product_type, status } = params;
    const { skip, take } = getPaginationOptions(query, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query,
      searchFields: [{ field: 'name' }, { field: 'sku' }, { field: 'description' }],
      filterFields: [
        { key: 'product_type', field: 'product_type', type: 'string' },
        { key: 'status', field: 'status', type: 'string' },
        { key: 'business_unit_id', field: 'business_unit_id', type: 'string' },
      ],
      sortFields: [
        { key: 'id', field: 'id' },
        { key: 'name', field: 'name' },
        { key: 'sku', field: 'sku' },
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.product,
    });

    // Handle business_unit_id from query parameter vs data scope
    const hasBusinessUnitIdInQuery = queryWhere.business_unit_id !== undefined;

    const where: any = {
      ...queryWhere,
      is_deleted: false,
      ...(isOrganizationUser(user.data_scope) ? { organization_id: organization } : {}),
      // Apply data scope business_unit_id filter only if no business_unit_id specified in query
      // If business_unit_id is specified in query, it takes precedence over data scope
      ...(isBusinessUnitUser(user.data_scope) && !hasBusinessUnitIdInQuery
        ? { business_unit_id: { in: business_unit } }
        : {}),
      ...(isLocationUser(user.data_scope) ? { location_id: { in: location } } : {}),
      ...(isSubLocationUser(user.data_scope) ? { sub_location_id: { in: sub_location } } : {}),
    };

    const selectFields = query.is_limited
      ? {
          id: true,
          name: true,
          sku: true,
          product_type: true,
          status: true,
          business_unit_id: true,
          business_unit: {
            select: {
              id: true,
              name: true,
            },
          },
        }
      : {
          id: true,
          name: true,
          sku: true,
          description: true,
          short_description: true,
          is_tax_inclusive: true,
          product_type: true,
          status: true,
          created_at: true,
          updated_at: true,
        };

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        skip,
        take,
        where,
        orderBy,
        select: selectFields,
      }),
      prisma.product.count({ where }),
    ]);

    const dataToSend = {
      pageHeader: {
        title: 'Products',
        key: 'products',
        showSearch: true,
        showAdd: true,
        addType: 'page',
        showDateRangeFilter: false,
        filterBy: [
          {
            key: 'product_type',
            label: 'Product Type',
            type: 'string',
            options: [
              { label: 'Single', value: 'SINGLE' },
              { label: 'Bundle', value: 'BUNDLE' },
            ],
          },
          {
            key: 'status',
            label: 'Status',
            type: 'string',
            options: [
              { label: 'Draft', value: 'DRAFT' },
              { label: 'Published', value: 'PUBLISHED' },
              { label: 'Archived', value: 'ARCHIVED' },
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
          key: 'sku',
          title: 'SKU',
          type: 'text',
          width: 120,
          sortable: true,
        },
        {
          key: 'product_type',
          title: 'Type',
          type: 'text',
          width: 100,
          sortable: false,
        },
        {
          key: 'status',
          title: 'Status',
          type: 'text',
          width: 100,
          sortable: false,
        },
        {
          key: 'created_at',
          title: 'Created At',
          type: 'date',
          width: 150,
          sortable: true,
        },
      ],
      data: products,
    };

    return { products: dataToSend, total };
  }

  async getProductById(id: string | number) {
    let product = {};
    if (id !== 'new') {
      const productId = typeof id === 'string' ? parseInt(id, 10) : id;
      const productData = await prisma.product.findFirst({
        where: {
          id: productId,
          is_deleted: false,
        },
        include: {
          productCategories: {
            include: {
              category: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
          images: {
            orderBy: {
              sortOrder: 'asc',
            },
          },
          product_addon: {
            include: {
              addon: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
          product_attribute_value: {
            include: {
              attribute: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                },
              },
            },
          },
          prices: true,
          bundles: {
            select: {
              id: true,
              quantity: true,
              child_product_id: true,
              childProduct: {
                select: {
                  id: true,
                  name: true,
                  description: true,
                  images: {
                    select: {
                      imageUrl: true,
                    },
                  },
                },
              },
            },
          },
          productAccessRules: {
            include: {
              dateRules: true,
            },
          },
          // productCapacities: {
          //   include: {
          //     price_card: {
          //       select: {
          //         id: true,
          //         name: true,
          //       },
          //     },
          //     ticket_class: {
          //       select: {
          //         id: true,
          //         name: true,
          //       },
          //     },
          //   },
          // },
          productDistributionChannels: true,
          productTimeSlots: true,
        },
      });

      if (!productData) {
        throw new Error('Product not found');
      }

      const bundleItems = await prisma.bundle.findMany({
        where: {
          parent_product_id: productData.id,
        },
        include: {
          childProduct: {
            select: {
              id: true,
              name: true,
              description: true,
              images: {
                select: {
                  imageUrl: true,
                },
              },
            },
          },
        },
      });

      // Transform to match CreateProductPayload structure
      // console.log('productData', productData);
      // console.log('productData.bundles===>', productData.bundles);

      product = {
        id: productData.id,
        name: productData.name,
        description: productData.description,
        shortDescription: productData.short_description,
        sku: productData.sku,
        base_price_card_id: productData.base_price_card_id,
        is_tax_inclusive: productData.is_tax_inclusive,
        product_type: productData.product_type,
        status: productData.status,
        business_unit_id: productData.business_unit_id,
        location_id: productData.location_id,
        sub_location_id: productData.sub_location_id,
        images: productData.images?.map(img => img.imageUrl) || [],
        categories: productData.productCategories?.map(pc => pc.category_id) || [],
        addons: productData.product_addon?.map(pa => pa.addon_id) || [],
        attributes: productData.product_attribute_value?.map(pav => pav.attribute_id) || [],
        bundle_items:
          bundleItems.map(bundle => ({
            product_id: bundle.child_product_id,
            name: bundle.childProduct.name,
            description: bundle.childProduct.description ?? null,
            image_url: bundle.childProduct.images?.[0]?.imageUrl ?? null,
            quantity: bundle.quantity,
          })) || [],
        product_prices:
          productData.prices?.map(price => ({
            sale_channel_id: price.sale_channel_id,
            price_card_id: price.price_card_id,
            is_active: price.is_active,
          })) || [],
        access_rules:
          productData.productAccessRules?.map(rule => ({
            rule_type: rule.ruleType,
            priority: rule.priority,
            is_blocking_rule: rule.isBlockingRule,
            is_stackable_rule: rule.isStackable,
            valid_from: rule.validFrom ? rule.validFrom.toISOString().split('T')[0] : undefined,
            valid_to: rule.validTo ? rule.validTo.toISOString().split('T')[0] : undefined,
            valid_days_from_issue: rule.validDaysFromIssue ?? undefined,
            time_slot_range_id: rule.time_slot_range_id ?? undefined,
            max_daily_usage: rule.maxDailyUses ?? undefined,
            max_hourly_usage: rule.maxHourlyUses ?? undefined,
            max_total_usage: rule.maxTotalUses ?? undefined,
            date_overrides:
              rule.dateRules?.map(override => ({
                date: override.date.toISOString().split('T')[0],
                max_daily_uses_override: override.maxDailyUsesOverride ?? undefined,
                is_blocked: override.isBlocked,
              })) || [],
          })) || [],
        // product_capacity:
        //   productData.productCapacities?.map(cap => ({
        //     ticket_class_id: cap.ticket_class_id,
        //     capacity: cap.capacity,
        //     is_active: cap.is_active,
        //   })) || [],
        distribution_channel:
          productData.productDistributionChannels?.map(dc => ({
            business_unit_id: dc.business_unit_id,
            location_id: dc.location_id ?? null,
            sub_location_id: dc.sub_location_id ?? null,
          })) || [],
        product_time_slots: productData.productTimeSlots?.map(ts => ts.time_slot_range_id) || [],
      };
    }

    return product;
  }

  async createProduct(organization_id: string, payload: CreateProductPayload) {
    const {
      name,
      description,
      shortDescription,
      base_price_card_id,
      is_tax_inclusive = true,
      product_type,
      status = 'DRAFT',
      business_unit_id,
      location_id,
      sub_location_id,
      images,
      categories,
      addons,
      attributes,
      bundle_items,
      product_prices,
      access_rules,
      // product_capacity,
      product_time_slots,
      distribution_channel,
    } = payload;

    // Validate business_unit_id is required for SKU generation
    if (!business_unit_id) {
      throw new Error('Business unit is required to generate SKU');
    }

    // Get business unit code
    const businessUnit = await prisma.business_unit.findFirst({
      where: {
        id: business_unit_id,
        is_deleted: false,
      },
      select: {
        code: true,
      },
    });

    if (!businessUnit || !businessUnit.code) {
      throw new Error('Business unit not found or missing code');
    }

    // Generate SKU: {business_unit_code}-{incrementing_number}
    // Find the highest number for this business unit code
    const existingProducts = await prisma.product.findMany({
      where: {
        organization_id,
        sku: {
          startsWith: `${businessUnit.code}-`,
        },
        is_deleted: false,
      },
      select: {
        sku: true,
      },
      orderBy: {
        sku: 'desc',
      },
      take: 1,
    });

    let nextNumber = 1;
    if (existingProducts.length > 0 && existingProducts[0]) {
      const lastSku = existingProducts[0].sku;
      if (lastSku) {
        const match = lastSku.match(/-(\d+)$/);
        if (match && match[1]) {
          nextNumber = parseInt(match[1], 10) + 1;
        }
      }
    }

    const sku = `${businessUnit.code}-${nextNumber.toString().padStart(3, '0')}`;

    // Validate categories exist
    if (categories && categories.length > 0) {
      const categoryCount = await prisma.category.count({
        where: { id: { in: categories } },
      });
      if (categoryCount !== categories.length) {
        throw new Error('One or more categories not found');
      }
    }

    // Validate addons exist
    if (addons && addons.length > 0) {
      const addonCount = await prisma.addon.count({
        where: {
          id: { in: addons },
          is_deleted: false,
        },
      });

      if (addonCount !== addons.length) {
        throw new Error('One or more addons not found');
      }
    }

    // Validate attributes exist
    if (attributes && attributes.length > 0) {
      const attributeCount = await prisma.attribute.count({
        where: {
          id: { in: attributes },
          is_deleted: false,
        },
      });

      if (attributeCount !== attributes.length) {
        throw new Error('One or more attributes not found');
      }
    }

    // Validate bundle items if product type is BUNDLE
    if (product_type === 'BUNDLE' && bundle_items && bundle_items.length > 0) {
      for (const item of bundle_items) {
        if (item.product_id) {
          const bundleProduct = await prisma.product.findFirst({
            where: {
              id: item.product_id,
              is_deleted: false,
            },
          });

          if (!bundleProduct) {
            throw new Error(`Bundle product ${item.product_id} not found`);
          }
        }
      }
    }

    // Validate price card classes for capacity
    // if (product_capacity && product_capacity.length > 0) {
    //   for (const cap of product_capacity) {
    //     const ticketClass = await prisma.ticket_class.findFirst({
    //       where: {
    //         id: cap.ticket_class_id,
    //       },
    //     });

    //     if (!ticketClass) {
    //       throw new Error(`Ticket class ${cap.ticket_class_id} not found`);
    //     }
    //   }
    // }

    // Validate time slot ranges exist
    if (product_time_slots && product_time_slots.length > 0) {
      const timeSlotRangeCount = await prisma.time_slot_range.count({
        where: { id: { in: product_time_slots } },
      });

      if (timeSlotRangeCount !== product_time_slots.length) {
        throw new Error('One or more time slot ranges not found');
      }
    }

    // Create product with all nested relations
    const product = await prisma.$transaction(async tx => {
      const newProduct = await tx.product.create({
        data: {
          organization_id,
          name,
          description: description ?? null,
          short_description: shortDescription ?? null,
          sku,
          base_price_card_id,
          is_tax_inclusive,
          product_type,
          status,
          is_deleted: false,
          business_unit_id: business_unit_id ?? null,
          location_id: location_id ?? null,
          sub_location_id: sub_location_id ?? null,
        },
      });

      // Create images
      if (images && images.length > 0) {
        await tx.product_image.createMany({
          data: images.map((img, index) => ({
            productId: newProduct.id,
            imageUrl: img,
            sortOrder: index,
            isPrimary: index === 0,
          })),
        });
      }

      // Create product-category relations
      if (categories && categories.length > 0) {
        await tx.product_category.createMany({
          data: categories.map(category_id => ({
            product_id: newProduct.id,
            category_id,
          })),
        });
      }

      // Create product-addon relations
      if (addons && addons.length > 0) {
        await tx.product_addon.createMany({
          data: addons.map(addon_id => ({
            product_id: newProduct.id,
            addon_id,
          })),
        });
      }

      // Create product-attribute relations
      if (attributes && attributes.length > 0) {
        await tx.product_attribute_value.createMany({
          data: attributes.map(attribute_id => ({
            product_id: newProduct.id,
            attribute_id,
          })),
        });
      }

      // Create bundle items
      if (product_type === 'BUNDLE' && bundle_items && bundle_items.length > 0) {
        await tx.bundle.createMany({
          data: bundle_items.map(item => ({
            parent_product_id: newProduct.id,
            child_product_id: item.product_id!,
            quantity: item.quantity ?? 1,
          })),
        });
      }

      // Create product prices
      if (product_prices && product_prices.length > 0) {
        await tx.product_price.createMany({
          data: product_prices.map(pp => ({
            product_id: newProduct.id,
            // channel: pp.channel,
            sale_channel_id: pp.sale_channel_id,
            price_card_id: pp.price_card_id,
            is_active: pp.is_active,
          })),
        });
      }

      // Create access rules
      if (access_rules && access_rules.length > 0) {
        for (const rule of access_rules) {
          await tx.product_access_rule.create({
            data: {
              productId: newProduct.id,
              ruleType: rule.rule_type,
              priority: rule.priority ?? 0,
              isBlockingRule: rule.is_blocking_rule ?? false,
              isStackable: rule.is_stackable_rule ?? false,
              validFrom: rule.valid_from ? new Date(rule.valid_from) : null,
              validTo: rule.valid_to ? new Date(rule.valid_to) : null,
              validDaysFromIssue: rule.valid_days_from_issue ?? null,
              // startTime: rule.start_time ?? null,
              // endTime: rule.end_time ?? null,
              time_slot_range_id: rule.time_slot_range_id ?? null,
              maxDailyUses: rule.max_daily_usage ?? null,
              maxHourlyUses: rule.max_hourly_usage ?? null,
              maxTotalUses: rule.max_total_usage ?? null,
            },
          });

          //   // Create date overrides
          //   if (rule.date_overrides && rule.date_overrides.length > 0) {
          //     await tx.product_access_date_override.createMany({
          //       data: rule.date_overrides.map(override => ({
          //         accessRuleId: accessRule.id,
          //         date: new Date(override.date),
          //         maxDailyUsesOverride: override.max_daily_uses_override ?? null,
          //         isBlocked: override.is_blocked ?? false,
          //       })),
          //     });
          //   }
        }
      }

      // Create product capacities
      // if (product_capacity && product_capacity.length > 0) {
      //   const basePriceCard = await tx.price_card.findFirst({
      //     where: {
      //       id: base_price_card_id,
      //     },
      //     select: {
      //       id: true,
      //       priceCardClasses: {
      //         select: {
      //           ticket_class_id: true,
      //         },
      //       },
      //     },
      //   });
      //   if (!basePriceCard) {
      //     throw new Error('Base price card not found');
      //   }
      //   for (const cap of product_capacity) {
      //     const priceCardClass = basePriceCard.priceCardClasses.find(
      //       pc => pc.ticket_class_id === cap.ticket_class_id,
      //     );

      //     if (priceCardClass) {
      //       await tx.product_capacity.create({
      //         data: {
      //           product_id: newProduct.id,
      //           price_card_id: basePriceCard.id,
      //           ticket_class_id: cap.ticket_class_id,
      //           capacity: cap.capacity,
      //           is_active: cap.is_active ?? false,
      //           is_deleted: false,
      //         },
      //       });
      //     }
      //   }
      // }

      // Create distribution channels
      if (distribution_channel && distribution_channel.length > 0) {
        await tx.product_distribution_channel.createMany({
          data: distribution_channel.map(dc => ({
            product_id: newProduct.id,
            business_unit_id: dc.business_unit_id,
            location_id: dc.location_id ?? null,
            sub_location_id: dc.sub_location_id ?? null,
          })),
        });
      }

      // Create product time slots
      if (product_time_slots && product_time_slots.length > 0) {
        await tx.product_time_slot.createMany({
          data: product_time_slots.map(tsr => ({
            product_id: newProduct.id,
            time_slot_range_id: tsr,
          })),
        });
      }

      return newProduct;
    });

    return await this.getProductById(product.id);
  }

  async updateProduct(organization_id: string, id: string | number, payload: UpdateProductPayload) {
    const productId = typeof id === 'string' ? parseInt(id, 10) : id;
    const existingProduct = await prisma.product.findFirst({
      where: {
        id: productId,
        is_deleted: false,
        organization_id,
      },
    });

    if (!existingProduct) {
      throw new Error('Product not found');
    }

    const updateData: any = {};

    if (payload.name !== undefined) {
      updateData.name = payload.name;
    }
    if (payload.description !== undefined) {
      updateData.description = payload.description ?? null;
    }
    if (payload.shortDescription !== undefined) {
      updateData.short_description = payload.shortDescription ?? null;
    }
    // SKU is auto-generated and immutable - it cannot be updated
    if (payload.base_price_card_id !== undefined) {
      updateData.base_price_card_id = payload.base_price_card_id;
    }
    if (payload.is_tax_inclusive !== undefined) {
      updateData.is_tax_inclusive = payload.is_tax_inclusive;
    }
    if (payload.product_type !== undefined) {
      updateData.product_type = payload.product_type;
    }
    if (payload.status !== undefined) {
      updateData.status = payload.status;
    }
    if (payload.business_unit_id !== undefined) {
      updateData.business_unit_id = payload.business_unit_id;
    }
    if (payload.location_id !== undefined) {
      updateData.location_id = payload.location_id;
    }
    if (payload.sub_location_id !== undefined) {
      updateData.sub_location_id = payload.sub_location_id;
    }

    // Update product basic fields
    const updatedProduct = await prisma.$transaction(async tx => {
      if (Object.keys(updateData).length > 0) {
        await tx.product.update({
          where: { id: productId },
          data: updateData,
        });
      }

      // Update images
      if (payload.images !== undefined) {
        await tx.product_image.deleteMany({
          where: { productId: productId },
        });

        if (payload.images.length > 0) {
          await tx.product_image.createMany({
            data: payload.images.map((img, index) => ({
              productId: productId,
              imageUrl: img,
              isPrimary: index === 0,
              sortOrder: index,
            })),
          });
        }
      }

      // Update product-category relations
      if (payload.categories !== undefined) {
        await tx.product_category.deleteMany({
          where: { product_id: productId },
        });

        if (payload.categories.length > 0) {
          await tx.product_category.createMany({
            data: payload.categories.map(category_id => ({
              product_id: productId,
              category_id,
            })),
          });
        }
      }

      // Update addons
      if (payload.addons !== undefined) {
        await tx.product_addon.deleteMany({
          where: { product_id: productId },
        });

        if (payload.addons.length > 0) {
          await tx.product_addon.createMany({
            data: payload.addons.map(addon_id => ({
              product_id: productId,
              addon_id,
            })),
          });
        }
      }

      // Update attributes
      if (payload.attributes !== undefined) {
        await tx.product_attribute_value.deleteMany({
          where: { product_id: productId },
        });

        if (payload.attributes.length > 0) {
          await tx.product_attribute_value.createMany({
            data: payload.attributes.map(attribute_id => ({
              product_id: productId,
              attribute_id,
            })),
          });
        }
      }

      // Update bundle items
      if (payload.bundle_items !== undefined) {
        await tx.bundle.deleteMany({
          where: { parent_product_id: productId },
        });

        // console.log('payload.bundle_items', payload.bundle_items);

        if (payload.bundle_items.length > 0) {
          // console.log('payload.bundle_items1', payload.bundle_items);
          await tx.bundle.createMany({
            data: payload.bundle_items.map(item => ({
              parent_product_id: productId,
              child_product_id: item.product_id!,
              quantity: item.quantity ?? 0,
            })),
          });
        }
      }

      // Update product prices
      if (payload.product_prices !== undefined) {
        await tx.product_price.deleteMany({
          where: { product_id: productId },
        });

        if (payload.product_prices.length > 0) {
          await tx.product_price.createMany({
            data: payload.product_prices.map(pp => ({
              product_id: productId,
              // channel: pp.channel,
              sale_channel_id: pp.sale_channel_id,
              price_card_id: pp.price_card_id,
              is_active: pp.is_active,
            })),
          });
        }
      }

      // Update access rules
      if (payload.access_rules !== undefined) {
        // Get existing rules to delete date overrides
        const existingRules = await tx.product_access_rule.findMany({
          where: { productId: productId },
          select: { id: true },
        });

        for (const rule of existingRules) {
          await tx.product_access_date_override.deleteMany({
            where: { accessRuleId: rule.id },
          });
        }

        await tx.product_access_rule.deleteMany({
          where: { productId: productId },
        });

        if (payload.access_rules.length > 0) {
          for (const rule of payload.access_rules) {
            const accessRule = await tx.product_access_rule.create({
              data: {
                productId: productId,
                ruleType: rule.rule_type,
                priority: rule.priority ?? 0,
                isBlockingRule: rule.is_blocking_rule ?? false,
                isStackable: rule.is_stackable_rule ?? false,
                validFrom: rule.valid_from ? new Date(rule.valid_from) : null,
                validTo: rule.valid_to ? new Date(rule.valid_to) : null,
                validDaysFromIssue: rule.valid_days_from_issue ?? null,
                // startTime: rule.start_time ?? null,
                // endTime: rule.end_time ?? null,
                time_slot_range_id: rule.time_slot_range_id ?? null,
                maxDailyUses: rule.max_daily_usage ?? null,
                maxHourlyUses: rule.max_hourly_usage ?? null,
                maxTotalUses: rule.max_total_usage ?? null,
              },
            });

            if (rule.date_overrides && rule.date_overrides.length > 0) {
              await tx.product_access_date_override.createMany({
                data: rule.date_overrides.map(override => ({
                  accessRuleId: accessRule.id,
                  date: new Date(override.date),
                  maxDailyUsesOverride: override.max_daily_uses_override ?? null,
                  isBlocked: override.is_blocked ?? false,
                })),
              });
            }
          }
        }
      }

      // Update product capacities
      // if (payload.product_capacity !== undefined) {
      //   await tx.product_capacity.deleteMany({
      //     where: { product_id: productId },
      //   });

      //   if (payload.product_capacity.length > 0) {
      //     const basePriceCard = await tx.price_card.findFirst({
      //       where: {
      //         id: existingProduct.base_price_card_id ?? '',
      //       },
      //       select: {
      //         id: true,
      //         priceCardClasses: {
      //           select: {
      //             id: true,
      //             ticket_class_id: true,
      //           },
      //         },
      //       },
      //     });

      //     if (!basePriceCard) {
      //       throw new Error('Base price card not found');
      //     }

      //     for (const cap of payload.product_capacity) {
      //       const priceCardClass = basePriceCard.priceCardClasses.find(
      //         pc => pc.ticket_class_id === cap.ticket_class_id,
      //       );

      //       if (priceCardClass) {
      //         await tx.product_capacity.create({
      //           data: {
      //             product_id: productId,
      //             price_card_id: basePriceCard.id,
      //             ticket_class_id: cap.ticket_class_id,
      //             capacity: cap.capacity,
      //             is_active: cap.is_active ?? false,
      //             is_deleted: false,
      //           },
      //         });
      //       }
      //     }
      //   }
      // }

      // Update distribution channels
      if (payload.distribution_channel !== undefined) {
        await tx.product_distribution_channel.deleteMany({
          where: { product_id: productId },
        });

        if (payload.distribution_channel.length > 0) {
          await tx.product_distribution_channel.createMany({
            data: payload.distribution_channel.map(dc => ({
              product_id: productId,
              business_unit_id: dc.business_unit_id,
              location_id: dc.location_id ?? null,
              sub_location_id: dc.sub_location_id ?? null,
            })),
          });
        }
      }

      // console.log('payload.product_time_slots', payload.product_time_slots);

      // Update product time slots
      if (payload.product_time_slots !== undefined) {
        // console.log('hit1===>', payload.product_time_slots);
        await tx.product_time_slot.updateMany({
          where: { product_id: productId },
          data: {
            is_deleted: true,
          },
        });

        if (payload.product_time_slots.length > 0) {
          // await tx.product_time_slot.upsert({
          //   // data: payload.product_time_slots.map(tsr => ({
          //   //   product_id: productId,
          //   //   time_slot_range_id: tsr,
          //   // })),
          // });
          for (const tsr of payload.product_time_slots) {
            // console.log('hit2===>', tsr);
            await tx.product_time_slot.upsert({
              where: {
                unique_product_time_slot: {
                  product_id: productId,
                  time_slot_range_id: tsr,
                  is_deleted: true,
                },
              },
              update: {
                is_deleted: false,
                is_active: true,
              },
              create: {
                product_id: productId,
                time_slot_range_id: tsr,
                is_deleted: false,
                is_active: true,
              },
            });
          }
        }
      }

      return await tx.product.findFirst({
        where: { id: productId },
      });
    });

    return await this.getProductById(updatedProduct!.id);
  }

  async deleteProduct(organization_id: string, id: string | number) {
    const productId = typeof id === 'string' ? parseInt(id, 10) : id;
    const existingProduct = await prisma.product.findFirst({
      where: {
        id: productId,
        is_deleted: false,
        organization_id,
      },
    });

    if (!existingProduct) {
      throw new Error('Product not found');
    }

    // Check if product is used in bundles
    const bundleCount = await prisma.bundle.count({
      where: {
        child_product_id: productId,
      },
    });

    if (bundleCount > 0) {
      throw new Error('Cannot delete product as it is used in bundles');
    }

    const deletedProduct = await prisma.product.update({
      where: { id: productId },
      data: {
        is_deleted: true,
        status: 'ARCHIVED',
      },
    });

    return {
      ...deletedProduct,
      base_price_card_id: deletedProduct.base_price_card_id,
    };
  }

  async getAllTimeSlotRanges(
    business_unit_id: string,
    location_id: string,
    sub_location_id: string,
  ) {
    if (!business_unit_id) {
      throw new Error('Business unit is required');
    }
    // if (sub_location_id && !location_id) {
    //   throw new Error('Location is required if sub location is provided');
    // }

    const timeSlotRanges = await prisma.time_slot_distribution_mapper.findMany({
      where: {
        is_active: true,
        is_deleted: false,
        business_unit_id,
        ...(location_id && { location_id }),
        ...(sub_location_id && { sub_location: { id: sub_location_id } }),
      },
      select: {
        time_slot_range: {
          select: {
            id: true,
            start_time: true,
            end_time: true,
          },
        },
      },
    });

    const transformedTimeSlotRanges = timeSlotRanges.map(timeSlotRange => ({
      id: timeSlotRange.time_slot_range.id,
      start_time: formatTimeToString(timeSlotRange.time_slot_range.start_time),
      end_time: formatTimeToString(timeSlotRange.time_slot_range.end_time),
    }));
    return transformedTimeSlotRanges;
  }

  async getBundleItems(organization_id: string, product_id?: number) {
    // console.log('product_id', product_id);

    const bundleItems = await prisma.product.findMany({
      where: {
        organization_id,
        is_deleted: false,
        id: product_id
          ? {
              not: product_id,
            }
          : undefined,
      },
      select: {
        id: true,
        name: true,
        description: true,
        images: {
          select: {
            imageUrl: true,
          },
        },
      },
    });

    const transformedBundleItems = bundleItems.map(item => ({
      id: item.id,
      name: item.name,
      description: item.description,
      image_url: item.images?.[0]?.imageUrl ?? null,
    }));

    return transformedBundleItems;
  }

  async getProductsByDistributionChannel(
    businessUnitId: string,
    user: AuthenticatedRequest['user'],
  ) {
    const { organization, business_unit, location, sub_location } = user.data_scope;

    // Build base where clause with data scope restrictions
    const baseWhere: any = {
      is_deleted: false,
      status: 'PUBLISHED',
      ...(isOrganizationUser(user.data_scope) ? { organization_id: organization } : {}),
      ...(isLocationUser(user.data_scope) ? { location_id: { in: location } } : {}),
      ...(isSubLocationUser(user.data_scope) ? { sub_location_id: { in: sub_location } } : {}),
    };

    // Find products where:
    // 1. business_unit_id matches (default distribution channel)
    // OR
    // 2. There's a product_distribution_channel entry with matching business_unit_id (additional distribution channels)
    const products = await prisma.product.findMany({
      where: {
        ...baseWhere,
        OR: [
          // Default distribution channel
          { business_unit_id: businessUnitId },
          // Additional distribution channels
          {
            productDistributionChannels: {
              some: {
                business_unit_id: businessUnitId,
              },
            },
          },
        ],
      },
      select: {
        id: true,
        name: true,
        sku: true,
        description: true,
        product_type: true,
        status: true,
        business_unit_id: true,
        location_id: true,
        sub_location_id: true,
        is_deleted: true,
        is_tax_inclusive: true,
        created_at: true,
        updated_at: true,
      },
      orderBy: {
        name: 'asc',
      },
    });

    // Apply business unit data scope filter if user is restricted to specific business units
    let filteredProducts = products;
    if (isBusinessUnitUser(user.data_scope)) {
      filteredProducts = products.filter(
        p => p.business_unit_id && business_unit.includes(p.business_unit_id),
      );
    }

    return filteredProducts;
  }

  /**
   * Get ticket types for given product IDs
   * Fetches ticket types that are associated with the products through:
   * 1. Reservation items (direct relationship)
   * 2. Price cards -> price card classes -> ticket types
   */
  async getTicketTypesByProducts(productIds: number[], organizationId: string) {
    if (!productIds || productIds.length === 0) {
      return [];
    }

    // Get ticket types from reservation items
    const reservationTicketTypes = await prisma.reservation_item.findMany({
      where: {
        product_id: { in: productIds },
        reservation: {
          is_deleted: false,
        },
      },
      select: {
        ticket_type_id: true,
        ticket_type: {
          select: {
            id: true,
            name: true,
            description: true,
            is_active: true,
          },
        },
      },
      distinct: ['ticket_type_id'],
    });

    // Get ticket types from price cards
    const priceCardTicketTypes = await prisma.product_price.findMany({
      where: {
        product_id: { in: productIds },
        product: {
          is_deleted: false,
          organization_id: organizationId,
        },
        price_card: {
          is_deleted: false,
        },
      },
      select: {
        price_card: {
          select: {
            priceCardClasses: {
              select: {
                priceCardTicketTypes: {
                  select: {
                    ticket_type: {
                      select: {
                        id: true,
                        name: true,
                        description: true,
                        is_active: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    // Combine and deduplicate ticket types
    const ticketTypeMap = new Map<string, any>();

    // Add from reservation items
    reservationTicketTypes.forEach((item) => {
      if (item.ticket_type && item.ticket_type.is_active) {
        ticketTypeMap.set(item.ticket_type.id, {
          id: item.ticket_type.id,
          name: item.ticket_type.name,
          description: item.ticket_type.description,
        });
      }
    });

    // Add from price cards
    priceCardTicketTypes.forEach((productPrice) => {
      productPrice.price_card?.priceCardClasses?.forEach((priceCardClass) => {
        priceCardClass.priceCardTicketTypes?.forEach((pctt) => {
          if (pctt.ticket_type && pctt.ticket_type.is_active) {
            ticketTypeMap.set(pctt.ticket_type.id, {
              id: pctt.ticket_type.id,
              name: pctt.ticket_type.name,
              description: pctt.ticket_type.description,
            });
          }
        });
      });
    });

    return Array.from(ticketTypeMap.values());
  }
}
