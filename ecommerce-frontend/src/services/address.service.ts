import { api } from "./api";
import type {
  Address,
  AddressInput,
  DeleteAddressResponse,
} from "../types/auth";

export const addressService = {
  async list(): Promise<Address[]> {
    const { data } = await api.get<Address[]>("/users/me/addresses");
    return data;
  },

  async create(payload: AddressInput): Promise<Address> {
    const { data } = await api.post<Address>(
      "/users/me/addresses",
      payload,
    );
    return data;
  },

  async update(
    addressId: string,
    payload: AddressInput,
  ): Promise<Address> {
    const { data } = await api.patch<Address>(
      `/users/me/addresses/${encodeURIComponent(addressId)}`,
      payload,
    );
    return data;
  },

  async delete(addressId: string): Promise<DeleteAddressResponse> {
    const { data } = await api.delete<DeleteAddressResponse>(
      `/users/me/addresses/${encodeURIComponent(addressId)}`,
    );
    return data;
  },
};
