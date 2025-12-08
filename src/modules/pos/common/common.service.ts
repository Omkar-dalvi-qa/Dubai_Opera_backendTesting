import { prisma } from '@/config/prisma';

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
