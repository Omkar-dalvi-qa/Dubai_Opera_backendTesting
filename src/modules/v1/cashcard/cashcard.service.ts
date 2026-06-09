import { prisma } from '@/config/prisma';
import {
  CreateCashCardPayload,
  UpdateCashCardPayload,
  RechargeCardPayload,
  // SwipeCardPayload,
  // CreateVendingMachinePayload,
  // UpdateVendingMachinePayload,
  // CreateVendingMachineConfigPayload,
  // UpdateVendingMachineConfigPayload,
  // EndPlaySessionPayload,
} from './cashcard.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import {
  Prisma,
  CashCardTransactionType,
  CashCardTransactionStatus,
  // PlaySessionStatus,
} from '@prisma/client';
import { assertGiftCardNotExpired } from '@/utils/gift-card.helper';

export class CashCardService {
  private stripPinCode<T extends Record<string, any>>(card: T): Omit<T, 'pin_code'> {
    const { pin_code, ...rest } = card;
    return rest as Omit<T, 'pin_code'>;
  }

  private stripPinCodeFromList<T extends Record<string, any>>(
    cards: T[],
  ): Array<Omit<T, 'pin_code'>> {
    return cards.map(card => this.stripPinCode(card));
  }

  private getUserName(user?: any): string | undefined {
    if (!user) return undefined;
    const first = String(user.first_name ?? '').trim();
    const last = String(user.last_name ?? '').trim();
    const full = `${first} ${last}`.trim();
    if (full) return full;
    const username = String(user.username ?? '').trim();
    return username || undefined;
  }

  private getUserEmail(user?: any): string | undefined {
    const email = String(user?.email ?? '').trim();
    return email || undefined;
  }

  private getUserPhone(user?: any): string | undefined {
    const phone = String(user?.mobile ?? '').trim();
    return phone || undefined;
  }

  private generatePinCode(): string {
    return String(Math.floor(1000 + Math.random() * 9000));
  }

  // =======================================================
  // CASH CARD METHODS
  // =======================================================

  async getAllCashCards(query: any) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { where, orderBy } = buildPrismaQuery({
      query,
      searchFields: [
        { field: 'card_number' },
        { field: 'holder_name' },
        { field: 'holder_email' },
        { field: 'holder_phone' },
        { field: 'card_serial' },
        { field: 'rfid_tag' },
      ],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'status', field: 'status', type: 'string' },
        { key: 'card_type', field: 'card_type', type: 'string' },
        { key: 'business_unit_id', field: 'business_unit_id', type: 'number' },
        { key: 'mobile', field: 'holder_phone', type: 'string' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'card_number', field: 'card_number' },
        { key: 'balance', field: 'balance' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.cash_card,
    });

    const isAll = true;
    const finalWhere = {
      ...where,
      is_deleted: false,
    };

    const [cards, total] = await Promise.all([
      prisma.cash_card.findMany({
        skip: isAll ? undefined : skip,
        take: isAll ? undefined : take,
        where: finalWhere,
        orderBy,
      }),
      prisma.cash_card.count({ where: finalWhere }),
    ]);

    return { cards: this.stripPinCodeFromList(cards as any[]), total };
  }

  async getCashCardById(id: number) {
    const card = await prisma.cash_card.findFirst({
      where: { id, is_deleted: false },
    });

    if (!card) {
      throw new Error('Cash card not found');
    }

    return this.stripPinCode(card as any);
  }

  async getCashCardByNumber(cardNumber: string) {
    const card = await prisma.cash_card.findFirst({
      where: {
        OR: [
          { card_number: cardNumber },
          { card_serial: cardNumber },
          { rfid_tag: cardNumber },
          { barcode: cardNumber },
        ],
        is_deleted: false,
        is_active: true,
      },
    });

    if (!card) {
      throw new Error('Cash card not found');
    }

    return this.stripPinCode(card as any);
  }

  async getCashCardsByUser(query: any) {
    const mobile = String(query?.mobile ?? '').trim();
    const email = String(query?.email ?? '').trim();
    const identifier = String(query?.identifier ?? '').trim()

    if (!mobile && !email && !identifier) {
      throw new Error('mobile, email, or identifier is required');
    }

    let identityFilter: any = {};

    if (identifier) {
      // Identifier can match against mobile or card_number
      identityFilter = {
        OR: [{ holder_phone: identifier }, { card_number: identifier }],
      };
    } else if (mobile && email) {
      identityFilter = {
        OR: [{ holder_phone: mobile }, { holder_email: email }],
      };
    } else if (mobile) {
      identityFilter = { holder_phone: mobile };
    } else {
      identityFilter = { holder_email: email };
    }

    const where: any = {
      is_deleted: false,
      is_active: true,
      ...identityFilter,
    };

    const cards = await prisma.cash_card.findMany({
      where,
      orderBy: { created_at: 'desc' },
    });
    return this.stripPinCodeFromList(cards as any[]);
  }

  /**
   * Calculate total amount from product IDs by fetching prices from price cards
   */
  private async calculateTotalFromProducts(
    productIds: number[],
    organizationId: number,
  ): Promise<number> {
    if (!productIds || productIds.length === 0) {
      return 0;
    }

    const products = await prisma.product.findMany({
      where: {
        id: { in: productIds },
        is_deleted: false,
        organization_id: organizationId,
      },
      select: {
        id: true,
        base_price_card_id: true,
      },
    });

    let total = 0;

    for (const product of products) {
      if (!product.base_price_card_id) {
        continue;
      }

      try {
        const priceCard = await prisma.price_card.findFirst({
          where: {
            id: product.base_price_card_id,
            is_deleted: false,
          },
          include: {
            priceCardClasses: {
              include: {
                priceCardTicketTypes: {
                  select: {
                    price: true,
                  },
                },
              },
            },
          },
        });

        if (!priceCard) {
          continue;
        }

        let price = 0;
        for (const priceCardClass of priceCard.priceCardClasses) {
          if (priceCardClass.priceCardTicketTypes.length > 0) {
            const priceValue = priceCardClass.priceCardTicketTypes[0]?.price;
            if (priceValue !== null && priceValue !== undefined) {
              price =
                typeof priceValue === 'object' && 'toNumber' in priceValue
                  ? priceValue.toNumber()
                  : Number(priceValue);
              if (!isNaN(price) && price > 0) {
                break;
              }
            }
          }
        }

        if (price > 0) {
          total += price;
        }
      } catch (error) {
        console.error(`Error calculating price for product ${product.id}:`, error);
        // Continue with other products
      }
    }

    return total;
  }

  async assertMaxCardsPerTransaction(
    productId: number,
    quantity: number,
    options?: {
      transactionId?: number;
      reservationId?: string;
      tx?: Prisma.TransactionClient;
      maxCards?: number | null;
    },
  ): Promise<void> {
    if (!Number.isFinite(productId) || productId <= 0 || quantity <= 0) {
      return;
    }

    const db = options?.tx ?? prisma;
    let maxCards = options?.maxCards;
    if (maxCards === undefined) {
      const config = await db.cash_card_config.findFirst({
        where: {
          product_id: productId,
          is_active: true,
          is_deleted: false,
        },
        select: { max_cards_per_transaction: true },
      });
      maxCards = config?.max_cards_per_transaction ?? null;
    }

    if (maxCards == null || maxCards <= 0) {
      return;
    }

    if (quantity > maxCards) {
      throw new Error(`Max cards per transaction is ${maxCards}`);
    }

    if (options?.transactionId) {
      const existingIssuedCount = await db.cash_card_transaction.count({
        where: {
          transaction_id: options.transactionId,
          ...(options.reservationId ? { reservation_id: options.reservationId } : {}),
          transaction_type: CashCardTransactionType.ISSUE,
          is_deleted: false,
        },
      });

      if (existingIssuedCount + quantity > maxCards) {
        throw new Error(`Max cards per transaction is ${maxCards}`);
      }
    }
  }

  async createCashCard(payload: CreateCashCardPayload, user?: any) {
    const generatedPinCode = this.generatePinCode();

    // Ensure Prisma model exists (schema might not yet have been migrated)
    const anyPrisma = prisma as any;
    if (!anyPrisma.cash_card || typeof anyPrisma.cash_card.create !== 'function') {
      throw new Error(
        'Cash card model is not configured in the database schema. Please run the cashcard migrations.',
      );
    }

    const organizationId = user?.data_scope?.organization;
    if (!organizationId) {
      throw new Error('Organization ID is required');
    }

    // If RFID tag is provided, check if it's already linked to another card
    // If yes, unlink it from that card (set to null) to allow reuse
    if (payload.rfid_tag) {
      const existingCardWithRfid = await anyPrisma.cash_card.findFirst({
        where: {
          rfid_tag: payload.rfid_tag,
          is_deleted: false,
        },
      });

      if (existingCardWithRfid) {
        // Unlink RFID from the existing card
        await anyPrisma.cash_card.update({
          where: { id: existingCardWithRfid.id },
          data: { rfid_tag: null },
        });
      }
    }

    // Calculate initial balance from product_ids if provided, otherwise use initial_balance
    let initialBalance = 0;
    if (payload.product_ids && payload.product_ids.length > 0) {
      initialBalance = await this.calculateTotalFromProducts(payload.product_ids, organizationId);
      if (initialBalance <= 0) {
        throw new Error('Total amount from selected products must be greater than 0');
      }
    } else if (payload.initial_balance !== undefined) {
      if (payload.initial_balance <= 0) {
        throw new Error('initial_balance must be greater than 0');
      }
      initialBalance = payload.initial_balance;
    } else {
      throw new Error('Either initial_balance or product_ids must be provided');
    }

    const configProductId = payload.product_ids?.[0];
    const cashCardConfig = configProductId
      ? await prisma.cash_card_config.findFirst({
          where: {
            product_id: configProductId,
            is_active: true,
            is_deleted: false,
          },
          select: {
            validity_days: true,
            max_cards_per_transaction: true,
          },
        })
      : null;

    if (configProductId && cashCardConfig?.max_cards_per_transaction && payload.transaction_id) {
      await this.assertMaxCardsPerTransaction(configProductId, 1, {
        transactionId: payload.transaction_id,
        reservationId: payload.reservation_id ?? undefined,
        maxCards: cashCardConfig.max_cards_per_transaction,
      });
    }

    const expiresAt =
      cashCardConfig?.validity_days && cashCardConfig.validity_days > 0
        ? new Date(Date.now() + cashCardConfig.validity_days * 24 * 60 * 60 * 1000)
        : null;

    // First create the card to get the auto-incremented primary key (id)
    const createdCard = await anyPrisma.cash_card.create({
      data: {
        // Temporary card number; will be updated immediately after using the primary key
        card_number: 'PENDING',
        card_type: payload.card_type || 'standard',
        business_unit_id: payload.business_unit_id,
        location_id: payload.location_id,
        sub_location_id: payload.sub_location_id,
        holder_name: payload.holder_name,
        holder_email: payload.holder_email,
        holder_phone: payload.holder_phone,
        pin_code: generatedPinCode,
        holder_age: payload.holder_age,
        balance: initialBalance,
        card_serial: payload.card_serial,
        rfid_tag: payload.rfid_tag,
        barcode: payload.barcode,
        expires_at: expiresAt,
        notes: payload.notes,
        issued_by: user?.id,
      },
    });

    // Now generate the final card number based on the primary key (id), e.g. CC00000001
    const finalCardNumber = this.formatCardNumberFromId(createdCard.id);

    const card = await anyPrisma.cash_card.update({
      where: { id: createdCard.id },
      data: { card_number: finalCardNumber },
    });

    // Create issue transaction if initial balance > 0
    if (initialBalance > 0) {
      const resolvedCustomerName = payload.holder_name ?? this.getUserName(user);
      const resolvedCustomerEmail = payload.holder_email ?? this.getUserEmail(user);
      const resolvedCustomerPhone = payload.holder_phone ?? this.getUserPhone(user);
      await prisma.cash_card_transaction.create({
        data: {
          cash_card_id: card.id,
          transaction_type: CashCardTransactionType.ISSUE,
          status: CashCardTransactionStatus.COMPLETED,
          amount: initialBalance,
          balance_before: 0,
          balance_after: initialBalance,
          customer_name: resolvedCustomerName,
          customer_email: resolvedCustomerEmail,
          customer_phone: resolvedCustomerPhone,
          description: 'Initial balance on card issue',
          processed_by: user?.id, // Set the user who processed this transaction
          transaction_id: payload.transaction_id,
          reservation_id: payload.reservation_id,
        },
      });
      if (payload.reservation_id) {
        await prisma.booking_record.updateMany({
          where: {
            reservation_id: payload.reservation_id,
            is_deleted: false,
            ...(payload.transaction_id ? { transaction_id: payload.transaction_id } : {}),
          },
          data: {
            gift_card_ids: { push: card.id },
            gift_card_numbers: { push: card.card_number },
            gift_card_amounts: { push: initialBalance.toFixed(2) },
            gift_card_balances: { push: initialBalance.toFixed(2) },
          },
        });
      }
    }
    return card;
  }

  async verifyCardPin(payload: { card_id?: number; card_number?: string; pin_code: string }) {
    const anyPrisma = prisma as any;
    const card = await anyPrisma.cash_card.findFirst({
      where: {
        is_deleted: false,
        is_active: true,
        ...(payload.card_id ? { id: payload.card_id } : { card_number: payload.card_number }),
      },
    });

    if (!card) {
      throw new Error('Gift card not found');
    }
    if (card.status !== 'active') {
      throw new Error('Gift card is not active');
    }
    assertGiftCardNotExpired(card);
    if (String(card.pin_code) !== String(payload.pin_code)) {
      throw new Error('Invalid PIN');
    }
    return {
      id: card.id,
      card_number: card.card_number,
      holder_name: card.holder_name,
      holder_phone: card.holder_phone,
      balance: card.balance,
    };
  }

  async updateCashCard(id: number, payload: UpdateCashCardPayload) {
    const existingCard = await prisma.cash_card.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existingCard) {
      throw new Error('Cash card not found');
    }

    // Handle RFID reassignment if rfid_tag is being updated
    const anyPrisma = prisma as any;
    if ((payload as any).rfid_tag && (payload as any).rfid_tag !== existingCard.rfid_tag) {
      // Check if the new RFID is already linked to another card
      const cardWithRfid = await anyPrisma.cash_card.findFirst({
        where: {
          rfid_tag: (payload as any).rfid_tag,
          id: { not: id }, // Exclude current card
          is_deleted: false,
        },
      });

      if (cardWithRfid) {
        // Unlink RFID from the other card
        await anyPrisma.cash_card.update({
          where: { id: cardWithRfid.id },
          data: { rfid_tag: null },
        });
      }
    }

    const updatedCard = await prisma.cash_card.update({
      where: { id },
      data: payload,
    });

    return updatedCard;
  }

  async deleteCashCard(id: number) {
    const existingCard = await prisma.cash_card.findFirst({
      where: { id, is_deleted: false },
    });
    //
    if (!existingCard) {
      throw new Error('Cash card not found');
    }

    const deletedCard = await prisma.cash_card.update({
      where: { id },
      data: { is_deleted: true, is_active: false },
    });

    return deletedCard;
  }

  async rechargeCard(payload: RechargeCardPayload, user?: any) {
    const organizationId = user?.data_scope?.organization;
    if (!organizationId) {
      throw new Error('Organization ID is required');
    }

    if (!payload.product_ids || payload.product_ids.length === 0) {
      throw new Error('product_ids is required for recharge');
    }
    const rechargeAmount = await this.calculateTotalFromProducts(
      payload.product_ids,
      organizationId,
    );
    if (rechargeAmount <= 0) {
      throw new Error('Total amount from selected products must be greater than 0');
    }

    const card = await prisma.cash_card.findFirst({
      where: {
        is_deleted: false,
        is_active: true,
        ...(payload.card_id
          ? { id: payload.card_id }
          : {
              OR: [
                payload.card_number ? { card_number: payload.card_number } : undefined,
                payload.card_serial ? { card_serial: payload.card_serial } : undefined,
                payload.rfid_tag ? { rfid_tag: payload.rfid_tag } : undefined,
                payload.barcode ? { barcode: payload.barcode } : undefined,
              ].filter(Boolean) as any[],
            }),
      },
    });

    if (!card) {
      throw new Error('Cash card not found or inactive');
    }

    if (card.status !== 'active') {
      throw new Error(`Cannot recharge card with status: ${card.status}`);
    }

    const balanceBefore = Number(card.balance);
    const balanceAfter = balanceBefore + rechargeAmount;

    // Update card balance
    const updatedCard = await prisma.cash_card.update({
      where: { id: card.id },
      data: {
        balance: balanceAfter,
        total_recharged: Number(card.total_recharged) + rechargeAmount,
        last_recharged_at: new Date(),
      },
    });

    // Create recharge transaction
    const resolvedCustomerName =
      payload.customer_name ?? card.holder_name ?? this.getUserName(user);
    const resolvedCustomerEmail =
      payload.customer_email ?? card.holder_email ?? this.getUserEmail(user);
    const resolvedCustomerPhone =
      payload.customer_phone ?? card.holder_phone ?? this.getUserPhone(user);
    await prisma.cash_card_transaction.create({
      data: {
        cash_card_id: card.id,
        transaction_type: CashCardTransactionType.RECHARGE,
        status: CashCardTransactionStatus.COMPLETED,
        amount: rechargeAmount,
        balance_before: balanceBefore,
        balance_after: balanceAfter,
        payment_method: payload.payment_method,
        payment_reference: payload.payment_reference,
        payment_mode_id: payload.payment_mode_id,
        customer_name: resolvedCustomerName,
        customer_email: resolvedCustomerEmail,
        customer_phone: resolvedCustomerPhone,
        description: payload.description || 'Card recharge',
        notes: payload.notes,
        processed_by: user?.id,
      },
    });

    return updatedCard;
  }

  // async swipeCard(payload: SwipeCardPayload, userId?: number) {
  //   // Find card by any identifier
  //   const card = await prisma.cash_card.findFirst({
  //     where: {
  //       OR: [
  //         payload.card_number ? { card_number: payload.card_number } : {},
  //         payload.card_serial ? { card_serial: payload.card_serial } : {},
  //         payload.rfid_tag ? { rfid_tag: payload.rfid_tag } : {},
  //         payload.barcode ? { barcode: payload.barcode } : {},
  //       ],
  //       is_deleted: false,
  //       is_active: true,
  //       status: 'active',
  //     },
  //   });

  //   if (!card) {
  //     throw new Error('Cash card not found or inactive');
  //   }

  //   // Check if card has active session
  //   const activeSession = await prisma.play_session.findFirst({
  //     where: {
  //       cash_card_id: card.id,
  //       status: PlaySessionStatus.ACTIVE,
  //       is_deleted: false,
  //     },
  //   });

  //   if (activeSession) {
  //     throw new Error('Card already has an active play session');
  //   }

  //   // Get vending machine and its configs
  //   const vendingMachine = await prisma.vending_machine.findFirst({
  //     where: {
  //       id: payload.vending_machine_id,
  //       is_deleted: false,
  //       is_active: true,
  //       status: 'active',
  //     },
  //     include: {
  //       machine_configs: {
  //         where: {
  //           is_active: true,
  //           is_deleted: false,
  //           valid_from: { lte: new Date() },
  //           OR: [{ valid_until: null }, { valid_until: { gte: new Date() } }],
  //         },
  //         orderBy: { created_at: 'desc' },
  //       },
  //     },
  //   });

  //   if (!vendingMachine) {
  //     throw new Error('Vending machine not found or inactive');
  //   }

  //   const activeConfigs = vendingMachine.machine_configs;
  //   if (!activeConfigs || activeConfigs.length === 0) {
  //     throw new Error('No active configuration found for this vending machine');
  //   }

  //   // If multiple configs exist and no config_id is provided, return configs for selection
  //   if (activeConfigs.length > 1 && !payload.machine_config_id) {
  //     return {
  //       requires_selection: true,
  //       configs: activeConfigs.map(c => ({
  //         id: c.id,
  //         time_limit_minutes: c.time_limit_minutes,
  //         pricing_type: c.pricing_type,
  //         price_per_minute: c.price_per_minute,
  //         total_price: c.total_price,
  //         min_card_balance: c.min_card_balance,
  //       })),
  //     };
  //   }

  //   // Get the selected config - MUST use the one specified in payload
  //   // If multiple configs exist, machine_config_id must be provided
  //   let config: (typeof activeConfigs)[0];
  //   if (payload.machine_config_id) {
  //     const selectedConfig = activeConfigs.find(c => c.id === payload.machine_config_id);
  //     if (!selectedConfig) {
  //       throw new Error('Selected configuration not found or inactive');
  //     }
  //     config = selectedConfig;
  //   } else {
  //     // If no config_id provided and multiple configs exist, this should have been caught above
  //     // But as fallback, use the first one (though this shouldn't happen)
  //     if (activeConfigs.length > 1) {
  //       throw new Error('Multiple configurations available. Please select a configuration.');
  //     }
  //     config = activeConfigs[0] as (typeof activeConfigs)[0];
  //   }

  //   // Check minimum balance
  //   if (config.min_card_balance && Number(card.balance) < Number(config.min_card_balance)) {
  //     throw new Error(`Insufficient balance. Minimum required: ${config.min_card_balance}`);
  //   }

  //   // Check balance based on pricing type
  //   if (
  //     config.pricing_type === 'PER_MINUTE' &&
  //     config.price_per_minute &&
  //     Number(config.price_per_minute) > 0
  //   ) {
  //     // For per-minute pricing, ensure user has at least 1 minute worth of balance
  //     if (Number(card.balance) < Number(config.price_per_minute)) {
  //       throw new Error(
  //         `Insufficient balance. Minimum required: $${config.price_per_minute} for 1 minute of play`,
  //       );
  //     }
  //   } else if (config.pricing_type === 'TOTAL_PRICE' && config.total_price) {
  //     // For total price, ensure user has enough balance for the full amount
  //     if (Number(card.balance) < Number(config.total_price)) {
  //       throw new Error(
  //         `Insufficient balance. Required: $${config.total_price} for ${config.time_limit_minutes} minutes`,
  //       );
  //     }
  //   }

  //   // Allocated time is always exactly the selected config's time_limit_minutes
  //   // This is what the user selected (e.g., if they selected 15 minutes, it's 15 minutes = 900 seconds)
  //   // Balance calculations and min/max limits should not modify this - user gets exactly what they selected
  //   const allocatedTimeSeconds = config.time_limit_minutes * 60;

  //   const balanceBefore = Number(card.balance);
  //   let amountToDeduct = 0;
  //   let balanceAfter = balanceBefore;

  //   // Always deduct amount on swipe - game starts after deduction
  //   if (config.pricing_type === 'TOTAL_PRICE' && config.total_price) {
  //     // Total price is deducted upfront
  //     amountToDeduct = Number(config.total_price);
  //     balanceAfter = balanceBefore - amountToDeduct;

  //     if (balanceAfter < 0) {
  //       throw new Error('Insufficient balance for this play session');
  //     }
  //   } else if (config.pricing_type === 'PER_MINUTE' && config.price_per_minute) {
  //     // For per-minute pricing, deduct for the full time limit upfront
  //     // This ensures game can start immediately after swipe
  //     const costForFullTime = config.time_limit_minutes * Number(config.price_per_minute);
  //     amountToDeduct = costForFullTime;
  //     balanceAfter = balanceBefore - amountToDeduct;

  //     if (balanceAfter < 0) {
  //       throw new Error('Insufficient balance for this play session');
  //     }
  //   }

  //   const now = new Date();
  //   const expectedEndTime = new Date(now.getTime() + allocatedTimeSeconds * 1000);

  //   // Store config details in metadata so session always uses original config values
  //   // even if config is changed later
  //   const sessionMetadata = {
  //     machine_config_id: config.id,
  //     time_limit_minutes: config.time_limit_minutes,
  //     pricing_type: config.pricing_type,
  //     price_per_minute: config.price_per_minute ? Number(config.price_per_minute) : null,
  //     total_price: config.total_price ? Number(config.total_price) : null,
  //   };

  //   // Create play session
  //   const playSession = await prisma.play_session.create({
  //     data: {
  //       cash_card_id: card.id,
  //       vending_machine_id: payload.vending_machine_id,
  //       swipe_time: now,
  //       start_time: now,
  //       expected_end_time: expectedEndTime,
  //       allocated_time: allocatedTimeSeconds,
  //       status: PlaySessionStatus.ACTIVE,
  //       balance_before: balanceBefore,
  //       balance_after: balanceAfter,
  //       amount_deducted: amountToDeduct > 0 ? amountToDeduct : null,
  //       auto_extend: payload.auto_extend || false,
  //       metadata: sessionMetadata,
  //     },
  //   });

  //   // Update card balance and last used
  //   await prisma.cash_card.update({
  //     where: { id: card.id },
  //     data: {
  //       balance: balanceAfter,
  //       total_spent: Number(card.total_spent) + amountToDeduct,
  //       last_used_at: now,
  //     },
  //   });

  //   // Create swipe transaction
  //   const resolvedCustomerName = card.holder_name ?? undefined;
  //   const resolvedCustomerEmail = card.holder_email ?? undefined;
  //   const resolvedCustomerPhone = card.holder_phone ?? undefined;
  //   await prisma.cash_card_transaction.create({
  //     data: {
  //       cash_card_id: card.id,
  //       vending_machine_id: payload.vending_machine_id,
  //       play_session_id: playSession.id,
  //       transaction_type: CashCardTransactionType.SWIPE,
  //       status: CashCardTransactionStatus.COMPLETED,
  //       amount: amountToDeduct,
  //       balance_before: balanceBefore,
  //       balance_after: balanceAfter,
  //       customer_name: resolvedCustomerName,
  //       customer_email: resolvedCustomerEmail,
  //       customer_phone: resolvedCustomerPhone,
  //       description: `Card swiped at ${vendingMachine.name}`,
  //       processed_by: userId,
  //     },
  //   });

  //   return {
  //     play_session: playSession,
  //     card: {
  //       ...card,
  //       balance: balanceAfter,
  //     },
  //     allocated_time_seconds: allocatedTimeSeconds,
  //     expected_end_time: expectedEndTime,
  //     start_game: true, // Game starts after successful deduction
  //   };
  // }

  // =======================================================
  // VENDING MACHINE METHODS
  // =======================================================

  // async getAllVendingMachines(query: any) {
  //   const { skip, take } = getPaginationOptions(query, 10);

  //   const { where, orderBy } = buildPrismaQuery({
  //     query,
  //     searchFields: [
  //       { field: 'name' },
  //       { field: 'code' },
  //       { field: 'manufacturer' },
  //       { field: 'model' },
  //     ],
  //     filterFields: [
  //       { key: 'is_active', field: 'is_active', type: 'boolean' },
  //       { key: 'status', field: 'status', type: 'string' },
  //       { key: 'machine_type', field: 'machine_type', type: 'string' },
  //       { key: 'business_unit_id', field: 'business_unit_id', type: 'number' },
  //     ],
  //     sortFields: [
  //       { key: 'created_at', field: 'created_at' },
  //       { key: 'updated_at', field: 'updated_at' },
  //       { key: 'name', field: 'name' },
  //       { key: 'code', field: 'code' },
  //     ],
  //     defaultSort: { key: 'created_at', sortOrder: 'desc' },
  //     modelWhereType: prisma.vending_machine,
  //   });

  //   const isAll = query.is_all === 'true' || query.is_all === true;
  //   const [machines, total] = await Promise.all([
  //     prisma.vending_machine.findMany({
  //       skip: isAll ? undefined : skip,
  //       take: isAll ? undefined : take,
  //       where,
  //       orderBy,
  //     }),
  //     prisma.vending_machine.count({ where }),
  //   ]);

  //   return { machines, total };
  // }

  // async getVendingMachineById(id: number) {
  //   const machine = await prisma.vending_machine.findFirst({
  //     where: { id, is_deleted: false },
  //     include: {
  //       machine_configs: {
  //         where: { is_deleted: false },
  //         orderBy: { created_at: 'desc' },
  //       },
  //     },
  //   });

  //   if (!machine) {
  //     throw new Error('Vending machine not found');
  //   }

  //   return machine;
  // }

  // async createVendingMachine(payload: CreateVendingMachinePayload) {
  //   const existingMachine = await prisma.vending_machine.findFirst({
  //     where: {
  //       code: payload.code,
  //       is_deleted: false,
  //     },
  //   });

  //   if (existingMachine) {
  //     throw new Error('Vending machine with this code already exists');
  //   }

  //   const machine = await prisma.vending_machine.create({
  //     data: {
  //       business_unit_id: payload.business_unit_id,
  //       location_id: payload.location_id,
  //       sub_location_id: payload.sub_location_id,
  //       name: payload.name,
  //       code: payload.code,
  //       description: payload.description,
  //       machine_type: payload.machine_type,
  //       manufacturer: payload.manufacturer,
  //       model: payload.model,
  //       serial_number: payload.serial_number,
  //       status: payload.status || 'active',
  //       installation_date: payload.installation_date,
  //       notes: payload.notes,
  //     },
  //   });

  //   return machine;
  // }

  // async updateVendingMachine(id: number, payload: UpdateVendingMachinePayload) {
  //   const existingMachine = await prisma.vending_machine.findFirst({
  //     where: { id, is_deleted: false },
  //   });

  //   if (!existingMachine) {
  //     throw new Error('Vending machine not found');
  //   }

  //   if (payload.code && payload.code !== existingMachine.code) {
  //     const duplicateCode = await prisma.vending_machine.findFirst({
  //       where: {
  //         id: { not: id },
  //         code: payload.code,
  //         is_deleted: false,
  //       },
  //     });

  //     if (duplicateCode) {
  //       throw new Error('Vending machine with this code already exists');
  //     }
  //   }

  //   const updatedMachine = await prisma.vending_machine.update({
  //     where: { id },
  //     data: payload,
  //   });

  //   return updatedMachine;
  // }

  // async deleteVendingMachine(id: number) {
  //   const existingMachine = await prisma.vending_machine.findFirst({
  //     where: { id, is_deleted: false },
  //   });

  //   if (!existingMachine) {
  //     throw new Error('Vending machine not found');
  //   }

  //   const deletedMachine = await prisma.vending_machine.update({
  //     where: { id },
  //     data: { is_deleted: true, is_active: false },
  //   });

  //   return deletedMachine;
  // }

  // =======================================================
  // VENDING MACHINE CONFIG METHODS
  // =======================================================

  // async createVendingMachineConfig(payload: CreateVendingMachineConfigPayload) {
  //   const machine = await prisma.vending_machine.findFirst({
  //     where: { id: payload.vending_machine_id, is_deleted: false },
  //   });

  //   if (!machine) {
  //     throw new Error('Vending machine not found');
  //   }

  //   const config = await prisma.vending_machine_config.create({
  //     data: {
  //       vending_machine_id: payload.vending_machine_id,
  //       time_limit_minutes: payload.time_limit_minutes,
  //       pricing_type: payload.pricing_type,
  //       price_per_minute: payload.price_per_minute,
  //       total_price: payload.total_price,
  //       min_card_balance: payload.min_card_balance,
  //       valid_from: payload.valid_from || new Date(),
  //       valid_until: payload.valid_until,
  //     },
  //   });

  //   return config;
  // }

  // async updateVendingMachineConfig(id: number, payload: UpdateVendingMachineConfigPayload) {
  //   const existingConfig = await prisma.vending_machine_config.findFirst({
  //     where: { id, is_deleted: false },
  //   });

  //   if (!existingConfig) {
  //     throw new Error('Vending machine configuration not found');
  //   }

  //   const updatedConfig = await prisma.vending_machine_config.update({
  //     where: { id },
  //     data: payload,
  //   });

  //   return updatedConfig;
  // }

  // async deleteVendingMachineConfig(id: number) {
  //   const existingConfig = await prisma.vending_machine_config.findFirst({
  //     where: { id, is_deleted: false },
  //   });

  //   if (!existingConfig) {
  //     throw new Error('Vending machine configuration not found');
  //   }

  //   const deletedConfig = await prisma.vending_machine_config.update({
  //     where: { id },
  //     data: {
  //       is_deleted: true,
  //       is_active: false,
  //     },
  //   });

  //   return deletedConfig;
  // }

  // =======================================================
  // PLAY SESSION METHODS
  // =======================================================

  // async getAllPlaySessions(query: any) {
  //   const { skip, take } = getPaginationOptions(query, 10);

  //   const { where, orderBy } = buildPrismaQuery({
  //     query,
  //     searchFields: [],
  //     filterFields: [
  //       { key: 'status', field: 'status', type: 'string' },
  //       { key: 'cash_card_id', field: 'cash_card_id', type: 'number' },
  //       { key: 'vending_machine_id', field: 'vending_machine_id', type: 'number' },
  //     ],
  //     sortFields: [
  //       { key: 'created_at', field: 'created_at' },
  //       { key: 'swipe_time', field: 'swipe_time' },
  //     ],
  //     defaultSort: { key: 'created_at', sortOrder: 'desc' },
  //     modelWhereType: prisma.play_session,
  //   });

  //   const [sessions, total] = await Promise.all([
  //     prisma.play_session.findMany({
  //       skip,
  //       take,
  //       where,
  //       orderBy,
  //       include: {
  //         cash_card: {
  //           select: {
  //             id: true,
  //             card_number: true,
  //             holder_name: true,
  //           },
  //         },
  //         vending_machine: {
  //           select: {
  //             id: true,
  //             name: true,
  //             code: true,
  //           },
  //         },
  //       },
  //     }),
  //     prisma.play_session.count({ where }),
  //   ]);

  //   return { sessions, total };
  // }

  // async endPlaySession(payload: EndPlaySessionPayload, userId?: number) {
  //   const session = await prisma.play_session.findFirst({
  //     where: {
  //       id: payload.play_session_id,
  //       is_deleted: false,
  //     },
  //     include: {
  //       cash_card: true,
  //     },
  //   });

  //   if (!session) {
  //     throw new Error('Play session not found');
  //   }

  //   // If session is already completed, return it without error (idempotent operation)
  //   if (session.status === PlaySessionStatus.COMPLETED) {
  //     return {
  //       play_session: session,
  //       card: session.cash_card,
  //     };
  //   }

  //   if (session.status !== PlaySessionStatus.ACTIVE) {
  //     throw new Error(`Cannot end session with status: ${session.status}`);
  //   }

  //   const now = new Date();
  //   const startTime = session.start_time || session.swipe_time;
  //   const actualDuration = Math.floor((now.getTime() - startTime.getTime()) / 1000);
  //   const allocatedTime = session.allocated_time;

  //   // Use the original config stored in session metadata
  //   // This ensures we always use the config values from when the session started
  //   // even if the config has been changed or deleted
  //   const sessionMetadata = (session.metadata as any) || {};
  //   const originalConfig = {
  //     id: sessionMetadata.machine_config_id,
  //     time_limit_minutes: sessionMetadata.time_limit_minutes || allocatedTime / 60,
  //     pricing_type: sessionMetadata.pricing_type || 'PER_MINUTE',
  //     price_per_minute: sessionMetadata.price_per_minute,
  //     total_price: sessionMetadata.total_price,
  //   };

  //   // If metadata doesn't have config info (for old sessions), try to find the config
  //   // But prefer using stored metadata
  //   // let config = originalConfig as typeof originalConfig;
  //   if (!originalConfig.id || !originalConfig.pricing_type) {
  //     const allocatedTimeMinutes = allocatedTime / 60;
  //     const machine = await prisma.vending_machine.findFirst({
  //       where: { id: session.vending_machine_id },
  //       include: {
  //         machine_configs: {
  //           where: {
  //             is_active: true,
  //             is_deleted: false,
  //             time_limit_minutes: allocatedTimeMinutes,
  //             valid_from: { lte: session.swipe_time },
  //             OR: [{ valid_until: null }, { valid_until: { gte: session.swipe_time } }],
  //           },
  //           orderBy: { created_at: 'desc' },
  //           take: 1,
  //         },
  //       },
  //     });
  //     const foundConfig = machine?.machine_configs[0];
  //     if (foundConfig) {
  //       // Update originalConfig with found config for fallback
  //       originalConfig.id = foundConfig.id;
  //       originalConfig.time_limit_minutes = foundConfig.time_limit_minutes;
  //       originalConfig.pricing_type = foundConfig.pricing_type;
  //       originalConfig.price_per_minute = foundConfig.price_per_minute
  //         ? Number(foundConfig.price_per_minute)
  //         : null;
  //       originalConfig.total_price = foundConfig.total_price
  //         ? Number(foundConfig.total_price)
  //         : null;
  //     }
  //   }
  //   const currentBalance = Number(session.cash_card.balance);
  //   let amountToCharge = 0;
  //   let finalBalance = currentBalance;

  //   // Calculate charge based on actual play time using original config from metadata
  //   // This ensures we always use the config values from when the session started
  //   if (originalConfig && originalConfig.pricing_type) {
  //     if (
  //       originalConfig.pricing_type === 'PER_MINUTE' &&
  //       originalConfig.price_per_minute &&
  //       Number(originalConfig.price_per_minute) > 0
  //     ) {
  //       // Charge based on actual play time, rounded up to nearest minute
  //       // 30 seconds = 1 minute, 90 seconds = 2 minutes, etc.
  //       const minutesPlayed = Math.ceil(actualDuration / 60); // Round up to nearest minute
  //       amountToCharge = minutesPlayed * Number(originalConfig.price_per_minute);
  //     } else if (originalConfig.pricing_type === 'TOTAL_PRICE' && originalConfig.total_price) {
  //       if (!session.amount_deducted) {
  //         // If total_price was not deducted on swipe, charge it now
  //         amountToCharge = Number(originalConfig.total_price);
  //       } else {
  //         // Total price was already deducted on swipe, no additional charge
  //         amountToCharge = 0;
  //       }
  //     }

  //     // Calculate refund if requested and applicable (only for TOTAL_PRICE)
  //     if (
  //       payload.refund_unused_time &&
  //       session.amount_deducted &&
  //       originalConfig.pricing_type === 'TOTAL_PRICE' &&
  //       originalConfig.total_price
  //     ) {
  //       const unusedTime = Math.max(0, allocatedTime - actualDuration);
  //       if (unusedTime > 0 && actualDuration < allocatedTime * 0.5) {
  //         // Refund 50% if less than half time used (only for total_price)
  //         const refundAmount = Number(session.amount_deducted) * 0.5;
  //         finalBalance = currentBalance + refundAmount;

  //         // Create refund transaction
  //         await prisma.cash_card_transaction.create({
  //           data: {
  //             cash_card_id: session.cash_card_id,
  //             vending_machine_id: session.vending_machine_id,
  //             play_session_id: session.id,
  //             transaction_type: CashCardTransactionType.REFUND,
  //             status: CashCardTransactionStatus.COMPLETED,
  //             amount: refundAmount,
  //             balance_before: currentBalance,
  //             balance_after: finalBalance,
  //             customer_name: session.cash_card.holder_name ?? undefined,
  //             customer_email: session.cash_card.holder_email ?? undefined,
  //             customer_phone: session.cash_card.holder_phone ?? undefined,
  //             description: 'Refund for unused play time',
  //             notes: payload.notes,
  //             processed_by: userId,
  //           },
  //         });
  //       }
  //     }
  //   }

  //   // Deduct charge for time-based pricing
  //   if (amountToCharge > 0) {
  //     finalBalance = currentBalance - amountToCharge;

  //     if (finalBalance < 0) {
  //       throw new Error('Insufficient balance to complete this session');
  //     }

  //     // Update card balance
  //     await prisma.cash_card.update({
  //       where: { id: session.cash_card_id },
  //       data: {
  //         balance: finalBalance,
  //         total_spent: Number(session.cash_card.total_spent) + amountToCharge,
  //       },
  //     });

  //     // Create charge transaction
  //     await prisma.cash_card_transaction.create({
  //       data: {
  //         cash_card_id: session.cash_card_id,
  //         vending_machine_id: session.vending_machine_id,
  //         play_session_id: session.id,
  //         transaction_type: CashCardTransactionType.SWIPE,
  //         status: CashCardTransactionStatus.COMPLETED,
  //         amount: amountToCharge,
  //         balance_before: currentBalance,
  //         balance_after: finalBalance,
  //         customer_name: session.cash_card.holder_name ?? undefined,
  //         customer_email: session.cash_card.holder_email ?? undefined,
  //         customer_phone: session.cash_card.holder_phone ?? undefined,
  //         description:
  //           originalConfig.pricing_type === 'PER_MINUTE'
  //             ? `Play session charge: ${Math.ceil(actualDuration / 60)} minute(s) at $${originalConfig.price_per_minute} per minute`
  //             : `Play session charge: $${originalConfig.total_price} for ${originalConfig.time_limit_minutes} minutes`,
  //         notes: payload.notes,
  //         processed_by: userId,
  //       },
  //     });
  //   } else if (amountToCharge === 0 && session.amount_deducted) {
  //     // Total price was already deducted, no additional charge needed
  //     finalBalance = currentBalance;
  //   }

  //   // Update session
  //   const updatedSession = await prisma.play_session.update({
  //     where: { id: session.id },
  //     data: {
  //       end_time: now,
  //       actual_play_duration: actualDuration,
  //       status: PlaySessionStatus.COMPLETED,
  //       amount_deducted: amountToCharge > 0 ? amountToCharge : session.amount_deducted,
  //       balance_after: finalBalance,
  //     },
  //     include: {
  //       cash_card: true,
  //     },
  //   });

  //   return {
  //     play_session: updatedSession,
  //     card: updatedSession.cash_card,
  //   };
  // }

  // async getPlaySessionRemainingTime(sessionId: number) {
  //   const session = await prisma.play_session.findFirst({
  //     where: {
  //       id: sessionId,
  //       is_deleted: false,
  //       status: PlaySessionStatus.ACTIVE,
  //     },
  //   });

  //   if (!session) {
  //     throw new Error('Play session not found or not active');
  //   }

  //   const now = new Date();
  //   const startTime = session.start_time || session.swipe_time;
  //   const elapsedSeconds = Math.floor((now.getTime() - startTime.getTime()) / 1000);
  //   const allocatedTime = session.allocated_time;
  //   const remainingSeconds = Math.max(0, allocatedTime - elapsedSeconds);
  //   const expectedEndTime =
  //     session.expected_end_time || new Date(startTime.getTime() + allocatedTime * 1000);

  //   return {
  //     session_id: session.id,
  //     remaining_seconds: remainingSeconds,
  //     elapsed_seconds: elapsedSeconds,
  //     allocated_seconds: allocatedTime,
  //     expected_end_time: expectedEndTime,
  //     is_expired: remainingSeconds <= 0,
  //   };
  // }

  // async markPlaySessionCompleted(sessionId: number, notes?: string) {
  //   const session = await prisma.play_session.findFirst({
  //     where: {
  //       id: sessionId,
  //       is_deleted: false,
  //     },
  //     include: {
  //       cash_card: true,
  //     },
  //   });

  //   if (!session) {
  //     throw new Error('Play session not found');
  //   }

  //   // If session is already completed, return it without error (idempotent operation)
  //   if (session.status === PlaySessionStatus.COMPLETED) {
  //     return {
  //       play_session: session,
  //       card: session.cash_card,
  //     };
  //   }

  //   // Only allow marking ACTIVE or EXPIRED sessions as completed
  //   if (
  //     session.status !== PlaySessionStatus.ACTIVE &&
  //     session.status !== PlaySessionStatus.EXPIRED
  //   ) {
  //     throw new Error(`Cannot mark session as completed. Current status: ${session.status}`);
  //   }

  //   const now = new Date();
  //   const startTime = session.start_time || session.swipe_time;
  //   const actualDuration = Math.floor((now.getTime() - startTime.getTime()) / 1000);

  //   // Update session status to COMPLETED
  //   const updatedSession = await prisma.play_session.update({
  //     where: { id: session.id },
  //     data: {
  //       end_time: now,
  //       actual_play_duration: actualDuration,
  //       status: PlaySessionStatus.COMPLETED,
  //       session_notes: notes || session.session_notes,
  //     },
  //     include: {
  //       cash_card: true,
  //     },
  //   });

  //   return {
  //     play_session: updatedSession,
  //     card: updatedSession.cash_card,
  //   };
  // }

  // =======================================================
  // HELPER METHODS
  // =======================================================

  /**
   * Legacy random card number generator (kept for backward compatibility if needed).
   * Not used for new gift cards anymore.
   */
  // private async generateUniqueCardNumber(): Promise<string> {
  //   let cardNumber: string;
  //   let isUnique = false;

  //   // If Prisma model for gift cards is not available (e.g. schema not yet migrated),
  //   // fall back to a timestamp-based card number to avoid runtime crashes.
  //   const anyPrisma = prisma as any;
  //   if (!anyPrisma.cash_card || typeof anyPrisma.cash_card.findFirst !== 'function') {
  //     const fallback = `CC${Date.now()}${Math.floor(Math.random() * 1000)}`.slice(0, 16);
  //     return fallback;
  //   }

  //   while (!isUnique) {
  //     // Generate 16-digit card number
  //     const randomPart = Math.floor(1000000000000000 + Math.random() * 9000000000000000);
  //     cardNumber = randomPart.toString().substring(0, 16);

  //     const existing = await prisma.cash_card.findFirst({
  //       where: { card_number: cardNumber, is_deleted: false },
  //     });

  //     if (!existing) {
  //       isUnique = true;
  //     }
  //   }

  //   return cardNumber;
  // }

  /**
   * Generate formatted card number based on primary key id.
   * Example: id = 1 => CC00000001
   */
  private formatCardNumberFromId(id: number): string {
    const padded = id.toString().padStart(8, '0');
    return `CC${padded}`;
  }

  // =======================================================
  // CASH CARD PRODUCTS METHODS
  // =======================================================

  async getCashCardProducts(query: { card_mode?: string; status?: string }, user: any) {
    const { organization } = user.data_scope;

    // Fetch organization currency
    const org = await prisma.organization.findFirst({
      where: { id: organization },
      select: {
        currency: {
          select: {
            id: true,
            code: true,
            symbol: true,
            name: true,
          },
        },
      },
    });

    const currency = org?.currency || { code: 'USD', symbol: '$', name: 'US Dollar', id: null };

    const productTypeFilter: any = 'CASH_CARD';

    const where: any = {
      product_type: productTypeFilter,
      is_deleted: false,
      organization_id: organization,
      ...(query.status ? { status: query.status } : {}),
    };

    const products = await prisma.product.findMany({
      where,
      select: {
        id: true,
        name: true,
        sku: true,
        product_type: true,
        status: true,
        base_price_card_id: true,
        business_unit_id: true,
        created_at: true,
        updated_at: true,
      },
      orderBy: {
        created_at: 'desc',
      },
    });

    // Fetch prices from price cards and include in response
    const productsWithPrices = await Promise.all(
      products.map(async product => {
        let price = 0;

        if (product.base_price_card_id) {
          try {
            const priceCard = await prisma.price_card.findFirst({
              where: {
                id: product.base_price_card_id,
                is_deleted: false,
              },
              include: {
                priceCardClasses: {
                  include: {
                    priceCardTicketTypes: {
                      select: {
                        price: true,
                      },
                    },
                  },
                },
              },
            });

            if (priceCard && priceCard.priceCardClasses.length > 0) {
              // Get the first price from the first ticket type
              for (const priceCardClass of priceCard.priceCardClasses) {
                if (priceCardClass.priceCardTicketTypes.length > 0) {
                  const firstTicketType = priceCardClass.priceCardTicketTypes[0];
                  const priceValue = firstTicketType?.price;

                  if (priceValue !== null && priceValue !== undefined) {
                    // Convert Decimal to number
                    price =
                      typeof priceValue === 'object' && 'toNumber' in priceValue
                        ? priceValue.toNumber()
                        : Number(priceValue);

                    if (!isNaN(price) && price > 0) {
                      break; // Use first valid price found
                    }
                  }
                }
              }
            }
          } catch (error) {
            console.error(`Error fetching price for product ${product.id}:`, error);
            // Continue with price = 0 if fetch fails
          }
        }

        return {
          ...product,
          price,
          currency: {
            code: currency.code,
            symbol: currency.symbol,
            name: currency.name,
          },
        };
      }),
    );

    return productsWithPrices;
  }

  async getCashCardTransactions(query: any, user?: any) {
    const { skip, take } = getPaginationOptions(query, 50);
    const userId = user?.id;

    if (!userId) {
      throw new Error('User ID is required');
    }

    const where: any = {
      processed_by: userId, // Filter by current user
      is_deleted: false,
    };

    // Filter by transaction type if provided
    if (query.transaction_type) {
      where.transaction_type = query.transaction_type;
    }

    // Filter by card_id if provided
    if (query.card_id) {
      where.cash_card_id = Number(query.card_id);
    }

    // Only show transactions for active, non-deleted cards and apply search if provided
    const cashCardFilter: any = {
      is_deleted: false,
      is_active: true,
    };

    if (query.search && String(query.search).trim() !== '') {
      const search = String(query.search).trim();
      cashCardFilter.OR = [
        {
          card_number: {
            contains: search,
          },
        },
        {
          holder_name: {
            contains: search,
          },
        },
        {
          holder_email: {
            contains: search,
          },
        },
        {
          holder_phone: {
            contains: search,
          },
        },
      ];
    }

    where.cash_card = cashCardFilter;

    const orderBy: any = {};
    if (query.sort) {
      const [field, order] = query.sort.split(':');
      orderBy[field] = order || 'desc';
    } else {
      orderBy.transaction_date = 'desc';
    }

    const isAll = query.is_all === 'true' || query.is_all === true;

    const [transactions, total] = await Promise.all([
      prisma.cash_card_transaction.findMany({
        skip: isAll ? undefined : skip,
        take: isAll ? undefined : take,
        where,
        orderBy,
        include: {
          cash_card: {
            select: {
              id: true,
              card_number: true,
              holder_name: true,
              holder_phone: true,
            },
          },
        },
      }),
      prisma.cash_card_transaction.count({ where }),
    ]);

    return { transactions, total };
  }
}
