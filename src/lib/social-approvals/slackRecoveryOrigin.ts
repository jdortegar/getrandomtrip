import {
  getNonproductionOrigin,
  isNonproductionDeployment,
} from "@/lib/deployment";

export function slackRecoveryOrigin() {
  if (!isNonproductionDeployment()) return null;
  const origin = getNonproductionOrigin();
  return origin?.startsWith("https://develop--") ? origin : null;
}
