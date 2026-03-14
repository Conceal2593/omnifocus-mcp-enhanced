import { addOmniFocusTask, AddOmniFocusTaskParams } from './addOmniFocusTask.js';
import { addProject, AddProjectParams } from './addProject.js';

// Define the parameters for the batch operation
export type BatchAddItemsParams = {
  type: 'task' | 'project';
  name: string;
  note?: string;
  dueDate?: string;
  deferDate?: string;
  plannedDate?: string;
  flagged?: boolean;
  estimatedMinutes?: number;
  tags?: string[];
  projectName?: string; // For tasks
  parentTaskId?: string; // For subtasks
  parentTaskName?: string; // For subtasks (alternative to ID)
  folderName?: string; // For projects
  sequential?: boolean; // For projects
};

// Define the result type for individual operations
type ItemResult = {
  success: boolean;
  id?: string;
  error?: string;
};

// Define the result type for the batch operation
type BatchResult = {
  success: boolean;
  results: ItemResult[];
  error?: string;
};

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  if (typeof error === 'string' && error.trim().length > 0) {
    return error;
  }

  if (error !== null && typeof error === 'object') {
    try {
      const serialized = JSON.stringify(error);
      if (serialized && serialized !== '{}') {
        return serialized;
      }
    } catch {
      // Ignore JSON serialization failures and use fallback below.
    }
  }

  return fallback;
}

/**
 * Add multiple items (tasks or projects) to OmniFocus
 */
export async function batchAddItems(items: BatchAddItemsParams[]): Promise<BatchResult> {
  try {
    if (!Array.isArray(items)) {
      return {
        success: false,
        results: [],
        error: 'Batch input must be an array of items.'
      };
    }

    if (items.length === 0) {
      return {
        success: false,
        results: [],
        error: 'Batch operation received 0 items. Provide at least one task or project to add.'
      };
    }

    // Results array to track individual operation outcomes
    const results: ItemResult[] = [];
    
    // Process each item in sequence
    for (const [index, item] of items.entries()) {
      try {
        if (item.type === 'task') {
          // Extract task-specific params
          const taskParams: AddOmniFocusTaskParams = {
            name: item.name,
            note: item.note,
            dueDate: item.dueDate,
            deferDate: item.deferDate,
            plannedDate: item.plannedDate,
            flagged: item.flagged,
            estimatedMinutes: item.estimatedMinutes,
            tags: item.tags,
            projectName: item.projectName,
            parentTaskId: item.parentTaskId,
            parentTaskName: item.parentTaskName
          };
          
          // Add task
          const taskResult = await addOmniFocusTask(taskParams);
          results.push({
            success: taskResult.success,
            id: taskResult.taskId,
            error: taskResult.error
          });
        } else if (item.type === 'project') {
          // Extract project-specific params
          const projectParams: AddProjectParams = {
            name: item.name,
            note: item.note,
            dueDate: item.dueDate,
            deferDate: item.deferDate,
            plannedDate: item.plannedDate,
            flagged: item.flagged,
            estimatedMinutes: item.estimatedMinutes,
            tags: item.tags,
            folderName: item.folderName,
            sequential: item.sequential
          };
          
          // Add project
          const projectResult = await addProject(projectParams);
          results.push({
            success: projectResult.success,
            id: projectResult.projectId,
            error: projectResult.error
          });
        } else {
          // Invalid type
          results.push({
            success: false,
            error: `Invalid item type for item ${index + 1}: ${(item as any).type}`
          });
        }
      } catch (itemError: unknown) {
        // Handle individual item errors
        const itemLabel = item?.name ? `"${item.name}"` : `at index ${index}`;
        results.push({
          success: false,
          error: `Failed to add item ${itemLabel}: ${getErrorMessage(itemError, 'Unknown error processing item')}`
        });
      }
    }
    
    const successCount = results.filter(result => result.success).length;
    const failureCount = results.length - successCount;

    // Determine overall success (true if at least one item was added successfully)
    const overallSuccess = successCount > 0;

    if (!overallSuccess) {
      const firstFailure = results.find(result => !result.success)?.error ?? 'No detailed error was returned for failed items.';
      return {
        success: false,
        results,
        error: `All ${failureCount} batch operations failed. First failure: ${firstFailure}`
      };
    }

    return {
      success: overallSuccess,
      results
    };
  } catch (error: unknown) {
    console.error("Error in batchAddItems:", error);
    return {
      success: false,
      results: [],
      error: getErrorMessage(error, 'Unknown error in batchAddItems')
    };
  }
} 
