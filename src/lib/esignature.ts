export type SignatureRequest = {
  documentId: string;
  signerName: string;
};

export type SignatureResult = {
  provider: "local-acknowledgement";
  signedName: string;
  signedAt: Date;
  message: string;
};

export function signatureProviderStatus() {
  return {
    provider: "local-acknowledgement" as const,
    configured: false,
    message:
      "No external e-signature provider is configured. Employees can record a local acknowledgement signature.",
  };
}

export function recordLocalSignature(input: SignatureRequest): SignatureResult {
  const signedName = input.signerName.trim();
  if (signedName.length < 2) {
    throw new Error("Enter the signer name to record an acknowledgement.");
  }
  return {
    provider: "local-acknowledgement",
    signedName,
    signedAt: new Date(),
    message: signatureProviderStatus().message,
  };
}
