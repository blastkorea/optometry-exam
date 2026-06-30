import { User } from '../types';

export const users: User[] = [
  {
    id: 'professor',
    name: '관리자 교수',
    role: 'professor',
    password: '1234',
  },
  {
    id: '202601001',
    name: '홍길동',
    role: 'student',
    password: 'pass01',
  },
  {
    id: '202601002',
    name: '성춘향',
    role: 'student',
    password: 'pass02',
  },
];

export const authenticateUser = (id: string, password: string): User | null => {
  const user = users.find(u => u.id === id && u.password === password);
  return user || null;
};

export const addStudent = (id: string, name: string, password: string): boolean => {
  if (users.find(u => u.id === id)) {
    return false;
  }
  users.push({ id, name, role: 'student', password });
  return true;
};

export const removeStudent = (id: string): boolean => {
  const index = users.findIndex(u => u.id === id && u.role === 'student');
  if (index === -1) return false;
  users.splice(index, 1);
  return true;
};

export const getStudents = (): User[] => {
  return users.filter(u => u.role === 'student');
};
