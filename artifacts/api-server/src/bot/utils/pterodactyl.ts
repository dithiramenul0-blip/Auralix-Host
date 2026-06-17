import axios from "axios";
import { logger } from "../../lib/logger.js";

export interface PterodactylConfig {
  baseUrl: string;
  apiKey: string;
}

export class PterodactylClient {
  private baseUrl: string;
  private apiKey: string;

  constructor(config: PterodactylConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, "");
    this.apiKey = config.apiKey;
  }

  private get headers() {
    return {
      Authorization: `Bearer ${this.apiKey}`,
      "Content-Type": "application/json",
      Accept: "Application/vnd.pterodactyl.v1+json",
    };
  }

  async request<T>(method: string, path: string, data?: unknown): Promise<T> {
    const url = `${this.baseUrl}/api/application${path}`;
    try {
      const resp = await axios({ method, url, headers: this.headers, data });
      return resp.data;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      logger.error({ err, path, method }, `Pterodactyl API error: ${msg}`);
      throw new Error(`Pterodactyl API error: ${msg}`);
    }
  }

  // ─── Servers ────────────────────────────────────────────────────────
  async listServers() { return this.request<unknown>("GET", "/servers"); }
  async getServer(id: string | number) { return this.request<unknown>("GET", `/servers/${id}`); }
  async createServer(data: unknown) { return this.request<unknown>("POST", "/servers", data); }
  async updateServer(id: string | number, data: unknown) { return this.request<unknown>("PATCH", `/servers/${id}/details`, data); }
  async updateBuild(id: string | number, data: unknown) { return this.request<unknown>("PATCH", `/servers/${id}/build`, data); }
  async updateStartup(id: string | number, data: unknown) { return this.request<unknown>("PATCH", `/servers/${id}/startup`, data); }
  async suspendServer(id: string | number) { return this.request<unknown>("POST", `/servers/${id}/suspend`); }
  async unsuspendServer(id: string | number) { return this.request<unknown>("POST", `/servers/${id}/unsuspend`); }
  async reinstallServer(id: string | number) { return this.request<unknown>("POST", `/servers/${id}/reinstall`); }
  async forceDeleteServer(id: string | number) { return this.request<unknown>("DELETE", `/servers/${id}/force`); }
  async deleteServer(id: string | number) { return this.request<unknown>("DELETE", `/servers/${id}`); }

  // ─── Nodes ──────────────────────────────────────────────────────────
  async listNodes() { return this.request<unknown>("GET", "/nodes"); }
  async getNode(id: string | number) { return this.request<unknown>("GET", `/nodes/${id}`); }
  async createNode(data: unknown) { return this.request<unknown>("POST", "/nodes", data); }
  async updateNode(id: string | number, data: unknown) { return this.request<unknown>("PATCH", `/nodes/${id}`, data); }
  async deleteNode(id: string | number) { return this.request<unknown>("DELETE", `/nodes/${id}`); }
  async getNodeConfiguration(id: string | number) { return this.request<unknown>("GET", `/nodes/${id}/configuration`); }
  async listNodeAllocations(id: string | number) { return this.request<unknown>("GET", `/nodes/${id}/allocations`); }
  async createNodeAllocation(id: string | number, data: unknown) { return this.request<unknown>("POST", `/nodes/${id}/allocations`, data); }
  async deleteNodeAllocation(nodeId: string | number, allocId: string | number) { return this.request<unknown>("DELETE", `/nodes/${nodeId}/allocations/${allocId}`); }

  // ─── Users ──────────────────────────────────────────────────────────
  async listUsers() { return this.request<unknown>("GET", "/users"); }
  async getUser(id: string | number) { return this.request<unknown>("GET", `/users/${id}`); }
  async createUser(data: unknown) { return this.request<unknown>("POST", "/users", data); }
  async updateUser(id: string | number, data: unknown) { return this.request<unknown>("PATCH", `/users/${id}`, data); }
  async deleteUser(id: string | number) { return this.request<unknown>("DELETE", `/users/${id}`); }
  async getUserByExternalId(extId: string) { return this.request<unknown>("GET", `/users/external/${extId}`); }

  // ─── Nests & Eggs ───────────────────────────────────────────────────
  async listNests() { return this.request<unknown>("GET", "/nests"); }
  async getNest(id: string | number) { return this.request<unknown>("GET", `/nests/${id}`); }
  async listEggs(nestId: string | number) { return this.request<unknown>("GET", `/nests/${nestId}/eggs`); }
  async getEgg(nestId: string | number, eggId: string | number) { return this.request<unknown>("GET", `/nests/${nestId}/eggs/${eggId}`); }

  // ─── Locations ──────────────────────────────────────────────────────
  async listLocations() { return this.request<unknown>("GET", "/locations"); }
  async getLocation(id: string | number) { return this.request<unknown>("GET", `/locations/${id}`); }
  async createLocation(data: unknown) { return this.request<unknown>("POST", "/locations", data); }
  async updateLocation(id: string | number, data: unknown) { return this.request<unknown>("PATCH", `/locations/${id}`, data); }
  async deleteLocation(id: string | number) { return this.request<unknown>("DELETE", `/locations/${id}`); }

  // ─── Databases ──────────────────────────────────────────────────────
  async listServerDatabases(serverId: string | number) { return this.request<unknown>("GET", `/servers/${serverId}/databases`); }
  async createServerDatabase(serverId: string | number, data: unknown) { return this.request<unknown>("POST", `/servers/${serverId}/databases`, data); }
  async deleteServerDatabase(serverId: string | number, dbId: string | number) { return this.request<unknown>("DELETE", `/servers/${serverId}/databases/${dbId}`); }
  async resetDatabasePassword(serverId: string | number, dbId: string | number) { return this.request<unknown>("POST", `/servers/${serverId}/databases/${dbId}/reset-password`); }
}

export function getPterodactylClient(panelUrl?: string, apiKey?: string): PterodactylClient | null {
  const url = panelUrl ?? process.env["PTERODACTYL_URL"];
  const key = apiKey ?? process.env["PTERODACTYL_API_KEY"];
  if (!url || !key) return null;
  return new PterodactylClient({ baseUrl: url, apiKey: key });
}
