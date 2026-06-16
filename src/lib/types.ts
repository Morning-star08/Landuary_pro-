export type UserRole = "owner" | "staff";

export type Profile = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
};

export type Hotel = {
  id: string;
  name: string;
  address: string;
  contact: string;
  bill_number_series: number;
};

export type ClothType = {
  id: string;
  name: string;
};

export type HotelRate = {
  id: string;
  hotel_id: string;
  cloth_type_id: string;
  rate: number;
  is_active: boolean;
  sort_order?: number | null;
  cloth_types?: ClothType | null;
  hotels?: Pick<Hotel, "id" | "name"> | null;
};

export type BillItem = {
  id: string;
  bill_id: string;
  cloth_type_id: string;
  quantity: number;
  rate_at_time: number;
  amount: number;
  cloth_types?: ClothType | null;
};

export type Bill = {
  id: string;
  hotel_id: string;
  bill_number: number;
  date: string;
  date_bs?: string | null;
  total_amount: number;
  is_paid: boolean;
  created_by: string | null;
  hotels?: Hotel | null;
  users?: Pick<Profile, "name" | "email"> | null;
  bill_items?: BillItem[];
};
