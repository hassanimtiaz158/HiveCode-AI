import { api } from "./api";

export function listDevelopers() {
  return api("/developers");
}

export function getMyDeveloperProfile() {
  return api("/developers/me");
}

export function updateMyDeveloperProfile(payload) {
  return api("/developers/me", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function listDeployments() {
  return api("/deployments");
}

export function getDeploymentDetail(requestId) {
  return api(`/deployments/${requestId}`);
}

export function createDeploymentRequest(payload) {
  return api("/deployments", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function assignDeveloperToDeployment(requestId, developerId) {
  return api(`/deployments/${requestId}/assign`, {
    method: "POST",
    body: JSON.stringify({ developer_id: developerId }),
  });
}

export function postWorkroomMessage(requestId, text) {
  return api(`/deployments/${requestId}/messages`, {
    method: "POST",
    body: JSON.stringify({ text }),
  });
}

export function submitDeploymentQuote(requestId, payload) {
  return api(`/deployments/${requestId}/quotes`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function acceptDeploymentQuote(requestId, quoteId, gatewayMethod) {
  return api(`/deployments/${requestId}/quotes/${quoteId}/accept`, {
    method: "POST",
    body: JSON.stringify({ gateway_method: gatewayMethod }),
  });
}

export function rejectDeploymentQuote(requestId, quoteId) {
  return api(`/deployments/${requestId}/quotes/${quoteId}/reject`, {
    method: "POST",
  });
}

export function postDeploymentLiveUrl(requestId, liveUrl) {
  return api(`/deployments/${requestId}/live-url`, {
    method: "POST",
    body: JSON.stringify({ live_url: liveUrl }),
  });
}

export function confirmDeploymentLive(requestId) {
  return api(`/deployments/${requestId}/confirm-live`, {
    method: "POST",
  });
}

export function listPlans() {
  return api("/plans");
}

export function getMySubscription() {
  return api("/subscriptions/me");
}

export function checkoutSubscription(planId, paymentMethod = "card") {
  return api("/subscriptions/checkout", {
    method: "POST",
    body: JSON.stringify({ plan_id: planId, payment_method: paymentMethod }),
  });
}

export function getLedgerData() {
  return api("/ledger");
}

export function markPayoutPaid(payoutId) {
  return api(`/payouts/${payoutId}/mark-paid`, {
    method: "POST",
  });
}

export function getAdminOverview() {
  return api("/admin/overview");
}
