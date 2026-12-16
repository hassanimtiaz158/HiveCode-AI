import { api } from "./api";

export function listProjects() {
  return api("/projects");
}

export function createProject(payload) {
  return api("/projects", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getProjectDetail(projectId) {
  return api(`/projects/${projectId}`);
}

export function getVersionFiles(projectId, versionN) {
  return api(`/projects/${projectId}/versions/${versionN}/files`);
}

export function rollbackVersion(projectId, versionN) {
  return api(`/projects/${projectId}/versions/${versionN}/rollback`, {
    method: "POST",
  });
}

export async function invokeProjectGraph(projectId, userPrompt, threadId = null) {
  const body = { user_prompt: userPrompt };
  if (threadId) body.thread_id = threadId;
  return api(`/projects/${projectId}/graph/invoke`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function submitClarifyAnswers(projectId, answers, threadId = null) {
  const body = { answers };
  if (threadId) body.thread_id = threadId;
  return api(`/projects/${projectId}/graph/clarify/answer`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function resumeProjectGraph(projectId, confirmed = true, threadId = null) {
  const resolvedThread = threadId || `proj_${projectId}`;
  return api(`/projects/${projectId}/graph/resume`, {
    method: "POST",
    body: JSON.stringify({ thread_id: resolvedThread, confirmed }),
  });
}
