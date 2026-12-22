/**
 * A business's subscription at a moment, judged by its dates: the stored status stays
 * "trial" after a trial has run out. Returns "paid", "trial" or "ended", or null if the
 * business did not exist yet.
 */
function subscriptionState(business, at) {
  const { createdAt, subscriptionStatus, subscriptionStart, subscriptionEnd } = business;
  if (createdAt > at) return null;
  if (subscriptionEnd && subscriptionEnd < at) return "ended";
  // "expired" without an end date gives no history, so it counts as ended throughout.
  if (subscriptionStatus === "expired" && !subscriptionEnd) return "ended";
  const paid = subscriptionStatus === "active" || subscriptionStatus === "expired";
  return paid && (subscriptionStart ?? createdAt) <= at ? "paid" : "trial";
}

function countSubscriptions(businesses, at) {
  const counts = { paid: 0, trial: 0, ended: 0 };
  for (const business of businesses) {
    const state = subscriptionState(business, at);
    if (state) counts[state] += 1;
  }
  return counts;
}

const SUBSCRIPTION_FIELDS = {
  createdAt: true,
  subscriptionStatus: true,
  subscriptionStart: true,
  subscriptionEnd: true,
};

module.exports = { subscriptionState, countSubscriptions, SUBSCRIPTION_FIELDS };
