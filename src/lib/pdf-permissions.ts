export type PermissionPreset =
  | "view-only"
  | "print-disabled"
  | "print-enabled";

export type QpdfRestrictions = {
  accessibility: "n";
  extract: "n";
  modify: "y" | "n" | "none";
  print: "full" | "none";
  useAes: "y";
};

export const permissionPresetMeta: Record<
  PermissionPreset,
  {
    label: string;
    description: string;
  }
> = {
  "view-only": {
    label: "View only",
    description: "Opens with the password but blocks printing, copying, and editing.",
  },
  "print-disabled": {
    label: "Print disabled",
    description: "Allows editing while keeping printing and content copying blocked.",
  },
  "print-enabled": {
    label: "Print enabled",
    description: "Allows printing while keeping editing and content copying blocked.",
  },
};

export function getRestrictionsForPreset(
  preset: PermissionPreset,
): QpdfRestrictions {
  switch (preset) {
    case "view-only":
      return {
        accessibility: "n",
        extract: "n",
        modify: "none",
        print: "none",
        useAes: "y",
      };
    case "print-disabled":
      return {
        accessibility: "n",
        extract: "n",
        modify: "y",
        print: "none",
        useAes: "y",
      };
    case "print-enabled":
      return {
        accessibility: "n",
        extract: "n",
        modify: "none",
        print: "full",
        useAes: "y",
      };
  }
}

export function isPermissionPreset(value: string): value is PermissionPreset {
  return value in permissionPresetMeta;
}
