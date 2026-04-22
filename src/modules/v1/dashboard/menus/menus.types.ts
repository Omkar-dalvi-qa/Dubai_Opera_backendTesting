import { Menu } from '@/types';

export interface UpdateMenusByBusinessUnitPayload {
  business_unit_id: number;
  role_id: number;
  menus: Menu[];
}

export interface MenusPayload {
  path: string;
  label: string;
  icon: string;
  sort_order: number;
  parent_id?: number;
  children?: MenusPayload[];
}
