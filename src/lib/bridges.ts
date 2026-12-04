export interface KnownBridge {
  name: string;
  addresses: string[]; // lowercase
}

// Curated bridge & relayer addresses across Ethereum, Base, Arbitrum, BSC
export const KNOWN_BRIDGES: KnownBridge[] = [
  {
    name: "Base Official Bridge",
    addresses: [
      "0x3154cf16ccdb4c6d922629664174b904d80f2c35", // L1StandardBridge
      "0x4200000000000000000000000000000000000010", // L2StandardBridge
      "0x49048044d57e1c92a77f79988d21fa8faf74e97e", // OptimismPortal
    ],
  },
  {
    name: "Across Bridge",
    addresses: [
      "0x5c7bcd6e7de5423a257d81b442095a1a6ced35c5", // Ethereum SpokePool
      "0x09aea4b2242abc8bb4bb78d537a67a245a7bec64", // Base SpokePool
      "0xe35e9842fceaca96570b734083f4a58e8f7c5f2a", // Arbitrum SpokePool
      "0x4e8e101924ede233c13e2d8622dc8aed2872d505", // BSC SpokePool
    ],
  },
  {
    name: "Stargate / LayerZero",
    addresses: [
      "0x1a44076050125825900e736c501f859c50fe728c", // LayerZero EndpointV2
      "0x66a71dcef29a0ffbdbe3c6a460a3b5bc225cd675", // LayerZero EndpointV1
    ],
  },
  {
    name: "Relay Bridge",
    addresses: [
      "0xf70da97812cb96acdf810712aa562db8dfa3dbef", // Relay Solver/Depository
      "0xa5f565650890fba1824ee0f21ebb9f60083e6865",
    ],
  },
  {
    name: "Arbitrum Bridge",
    addresses: [
      "0x8315177ab297ba92a06054ce80a67ed4dbd7ed3a", // Arbitrum Delayed Inbox
      "0x0000000000000000000000000000000000000064", // ArbSys
    ],
  },
  {
    name: "LiFi / Jumper",
    addresses: ["0x1231deb6f5749ef6ce6943a275a1d3e7486f4eae"],
  },
];

export function matchKnownBridge(
  ...addresses: (string | null | undefined)[]
): string | null {
  const normalized = addresses
    .filter((a): a is string => Boolean(a))
    .map((a) => a.toLowerCase());

  for (const bridge of KNOWN_BRIDGES) {
    if (normalized.some((addr) => bridge.addresses.includes(addr))) {
      return bridge.name;
    }
  }
  return null;
}
