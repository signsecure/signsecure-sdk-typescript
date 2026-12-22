import type {
	CreateWorkflowRequest,
	CreateWorkflowResponse,
	UpdateWorkflowRequest,
	WorkflowDefinition,
	WorkflowDetail,
	WorkflowRun,
	WorkflowLaunchRequest,
	WorkflowVersion,
} from "../models.js";
import type { Transport } from "../transport.js";

/** Reusable, versioned workflow definitions and launches. */

import { encodePathSegment } from "../path-segment.js";
export class WorkflowsResource {
	constructor(private readonly transport: Transport) {}

	public async list(): Promise<WorkflowDefinition[]> {
		const response = await this.transport.request<{
			items: WorkflowDefinition[];
		}>({
			method: "GET",
			path: "/workflows",
		});
		return response.items;
	}

	public create(body: CreateWorkflowRequest): Promise<CreateWorkflowResponse> {
		return this.transport.request({ method: "POST", path: "/workflows", body });
	}

	public get(workflowId: string): Promise<WorkflowDetail> {
		return this.transport.request({
			method: "GET",
			path: `/workflows/${encodePathSegment(workflowId)}`,
		});
	}

	public update(
		workflowId: string,
		body: UpdateWorkflowRequest,
	): Promise<WorkflowDetail> {
		return this.transport.request({
			method: "PATCH",
			path: `/workflows/${encodePathSegment(workflowId)}`,
			body,
		});
	}

	public publish(workflowId: string): Promise<WorkflowVersion> {
		return this.transport.request({
			method: "POST",
			path: `/workflows/${encodePathSegment(workflowId)}/publish`,
		});
	}

	public run(
		workflowId: string,
		body: WorkflowLaunchRequest,
	): Promise<WorkflowRun> {
		return this.transport.request({
			method: "POST",
			path: `/workflows/${encodePathSegment(workflowId)}/runs`,
			body,
		});
	}
}
