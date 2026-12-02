import axios from "axios";
import { tokenService } from "./token.service";
import { withNetworkRetry } from "./retry";

export type BCResponse<T> = {
  data: T;
};

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing environment variable ${name}.`);
  return value;
}

class BusinessCentralClient {
  // Company and environment come from the .env file (BC_COMPANY / BC_ENVIRONMENT),
  // not from the URL.
  private async getAxiosInstance() {
    const tenant = requiredEnv("TENANT_ID");
    const environment = requiredEnv("BC_ENVIRONMENT");
    const company = requiredEnv("BC_COMPANY");
    const token = await tokenService.getAccessToken();

    return axios.create({
      baseURL: `https://api.businesscentral.dynamics.com/v2.0/${tenant}/${environment}/ODataV4`,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      params: {
        Company: company,
      },
    });
  }

  async post<T>(endpoint: string, body: unknown): Promise<T> {
    return withNetworkRetry(
      async () => {
        const api = await this.getAxiosInstance();
        const response = await api.post(endpoint, body);
        return response.data;
      },
      { label: `BC request to ${endpoint}` },
    );
  }
}

export const bcClient = new BusinessCentralClient();
