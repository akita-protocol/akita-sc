import { describe, expect, test } from "vitest";
import {
  MAINNET_APP_IDS,
  NETWORK_PLUGIN_DEPLOYMENTS,
  PLUGIN_APP_ID_KEYS,
  TESTNET_APP_IDS,
  getKnownPluginAppIds,
  getPluginUpdate,
  resolvePluginDeployment,
} from "./networks";

describe("plugin deployment catalog", () => {
  test.each([
    ["testnet", TESTNET_APP_IDS],
    ["mainnet", MAINNET_APP_IDS],
  ] as const)("keeps latest %s deployments in NetworkAppIds", (network, appIds) => {
    const deployments = NETWORK_PLUGIN_DEPLOYMENTS[network]!;

    for (const key of PLUGIN_APP_ID_KEYS) {
      expect(deployments[key].length).toBeGreaterThan(0);
      expect(deployments[key][deployments[key].length - 1]?.appId).toBe(appIds[key]);
    }

    const knownIds = getKnownPluginAppIds(network);
    expect(new Set(knownIds).size).toBe(knownIds.length);
  });

  test("resolves a legacy plugin and identifies its update", () => {
    const legacy = resolvePluginDeployment("mainnet", 3368398585n);

    expect(legacy).toMatchObject({
      key: "optinPlugin",
      name: "Opt-in",
      revision: 1,
      isLatest: false,
      appId: 3368398585n,
    });
    expect(legacy?.latest.appId).toBe(MAINNET_APP_IDS.optinPlugin);
    expect(getPluginUpdate("mainnet", 3368398585n)?.latest.appId).toBe(MAINNET_APP_IDS.optinPlugin);
  });

  test("does not offer an update for latest or unknown plugins", () => {
    expect(getPluginUpdate("mainnet", MAINNET_APP_IDS.socialPlugin)).toBeUndefined();
    expect(resolvePluginDeployment("mainnet", 999999999999n)).toBeUndefined();
    expect(resolvePluginDeployment("localnet", 1n)).toBeUndefined();
  });

  test("retains intermediate manually replaced deployments", () => {
    const nfd = resolvePluginDeployment("mainnet", 3570637728n);

    expect(nfd).toMatchObject({ key: "nfdPlugin", revision: 2, isLatest: false });
    expect(nfd?.latest.appId).toBe(MAINNET_APP_IDS.nfdPlugin);

    // The deployment that release 2.0.0 replaced on 2026-11-26 stays resolvable, with the new one as its update.
    const replaced = resolvePluginDeployment("mainnet", 3572944055n);
    expect(replaced).toMatchObject({ key: "nfdPlugin", revision: 3, isLatest: false });
    expect(replaced?.latest.appId).toBe(3822994066n);

    // Release 2.0.0's deployment, replaced on 2026-12-23 by the owner-enrolled auto-renew plugin.
    const release2 = resolvePluginDeployment("mainnet", 3783369090n);
    expect(release2).toMatchObject({ key: "nfdPlugin", revision: 4, isLatest: false });
    expect(release2?.latest.appId).toBe(3822994066n);
    expect(MAINNET_APP_IDS.nfdPlugin).toBe(3822994066n);

    // Replaced on 2026-12-24 by the plugin that holds auto-renew to a price in dollars.
    const microAlgoCap = resolvePluginDeployment("mainnet", 3821509019n);
    expect(microAlgoCap).toMatchObject({ key: "nfdPlugin", revision: 5, isLatest: false });
  });

  test("records InferenceNetwork and InferencePlugin, which wallets install outside the catalog", () => {
    // akita-sc release/manifest.json, arc58/plugins/inference/InferencePlugin and inference/InferenceNetwork.
    expect(MAINNET_APP_IDS.inferenceNetwork).toBe(3784962089n);
    expect(MAINNET_APP_IDS.inferencePlugin).toBe(3784962543n);
    expect(TESTNET_APP_IDS.inferenceNetwork).toBe(777489805n);
    expect(TESTNET_APP_IDS.inferencePlugin).toBe(777489958n);
    // Like Guild, it is installed by its own flow (pay as you go), so it stays out of the catalog.
    expect((PLUGIN_APP_ID_KEYS as readonly string[]).includes("inferencePlugin")).toBe(false);
    expect(resolvePluginDeployment("mainnet", 3784962543n)).toBeUndefined();
  });

  test("records SocialClaim, the admin of claim-link gift wallets", () => {
    // akita-sc receipts/social-claim.json and receipts-testnet/social-claim.json (2026-12-22).
    expect(MAINNET_APP_IDS.socialClaim).toBe(3820963724n);
    expect(TESTNET_APP_IDS.socialClaim).toBe(781846717n);
  });
});
