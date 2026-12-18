import { adminCourseApi } from "./courses";
import { adminExamApi } from "./exams";
import { adminOfficeApi } from "./office";
import { adminUserApi } from "./users";

export const adminApi = {
  ...adminUserApi,
  ...adminCourseApi,
  ...adminExamApi,
  ...adminOfficeApi,
};
