import { prisma } from '@/config/prisma';
import { product_status } from '@prisma/client';

export class CommonService {
  async getPaymentModes(): Promise<any> {
    const paymentModes = await prisma.payment_mode.findMany({
      where: {
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        name: true,
        code: true,
      },
    });
    return paymentModes;
  }

  async getCategories(): Promise<any> {
    const categories = await prisma.category.findMany({
      where: {
        is_deleted: false,
        is_active: true,
        productCategories: {
          some: {
            product: {
              is_deleted: false,
              status: product_status.PUBLISHED,
            }
          }
        }
      },
      select: {
        id: true,
        name: true,
        slug: true,
      },
    });
    return categories;
  }
}
