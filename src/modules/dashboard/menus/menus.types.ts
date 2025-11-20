import { Menu } from '@/types';

export interface UpdateMenusByBusinessUnitPayload {
  business_unit_id: string;
  role_id: string;
  menus: Menu[];
}

export interface MenusPayload {
  path: string;
  label: string;
  icon: string;
  sort_order: number;
  parent_id?: string;
  children?: MenusPayload[];
}
