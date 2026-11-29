import api from "./api";

export type ManagedUser = {
  id: number;
  fullName: string;
  email: string;
  role: "STUDENT" | "DOCTOR" | "ADMIN";
  isActive: boolean;
  department: string | null;
  studentNumber: string | null;
  employeeNumber: string | null;
  createdAt: string;
};

export type CreateUserData = {
  fullName: string;
  email: string;
  password: string;
  role: "STUDENT" | "DOCTOR";
  department: string;
  studentNumber?: string;
  employeeNumber?: string;
};

export const getUsers = async (
  search = "",
  role = ""
): Promise<ManagedUser[]> => {
  const response = await api.get("/users", {
    params: {
      search: search || undefined,
      role: role || undefined,
    },
  });

  return response.data.users;
};

export const createUser = async (userData: CreateUserData) => {
  const response = await api.post("/users", userData);
  return response.data;
};

export const updateUserStatus = async (
  userId: number,
  isActive: boolean
) => {
  const response = await api.patch(`/users/${userId}/status`, {
    isActive,
  });

  return response.data;
};