import { prisma } from '../../../config/prisma';

export class TypeMappingService {
  async getAllTypeMappings() {
    const ticketTypeClasses = await prisma.ticket_type_class.findMany({
      where: {
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        ticket_type_id: true,
        ticket_class_id: true,
        capacity: true,
      },
    });

    const transformed = ticketTypeClasses.map(ticketTypeClass => ({
      ticket_type_id: ticketTypeClass.ticket_type_id,
      ticket_class_id: ticketTypeClass.ticket_class_id,
    }));
    return transformed;
  }

  async updateTypeMapping(id: string, payload: any) {
    console.log('payload ====>', payload);
    console.log('id ====>', id);
    return {};
  }
}
