export type TransactionOrderNumberParams = {
  order_number: string;
};

export type PartialCancelBody = {
  reservation_item_ids: number[];
};

export type PartialCancelPreviewResult = {
  refund_grand_total: number;
  current_grand_total: number;
  projected_grand_total: number;
  currency_symbol: string | null;
  currency_code: string | null;
  seats_remaining_after: number;
  seats_selected_for_cancel: number;
  full_cancellation?: boolean;
};
