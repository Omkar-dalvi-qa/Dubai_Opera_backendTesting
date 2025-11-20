import { Menu } from '@/types';

export interface CreateMenusByBusinessUnitPayload {
  business_unit_id: string;
  menu_data: {
    role_id: string;
    menus: Menu[];
  }[];
}

export interface MenusPayload {
  path: string;
  label: string;
  icon: string;
  sort_order: number;
  parent_id?: string;
  children?: MenusPayload[];
}
