export interface ISteadfastCreateOrderResponse {
  status: number;
  message?: string;
  consignment?: {
    consignment_id: number;
    tracking_code: string;
    invoice: string;
  };
  data?: {
    consignment_id?: number;
    tracking_code?: string;
    invoice?: string;
    status?: string;
  };
}

export interface ISteadfastStatusResponse {
  status: number;
  delivery_status?: string;
  return_status?: string;
}

export interface ISteadfastWebhookPayload {
  invoice?: string;
  consignment_id?: string | number;
  tracking_code?: string;

  delivery_status?: string;
  return_status?: string;

  status?: string;

  [key: string]: unknown;
}
