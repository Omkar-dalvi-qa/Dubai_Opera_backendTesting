import { Menu } from '@/types';

export interface CreateMenusByBusinessUnitPayload {
  business_unit_id: string;
  menu_data: {
    role_id: string;
    menus: Menu[];
  }[];
}
