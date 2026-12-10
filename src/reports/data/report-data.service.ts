import { Injectable } from '@nestjs/common';
import {
  ReportDataset,
  ReportRow,
} from '../generators/report-generator.abstract';

interface SampleUserRecord {
  id: number;
  name: string;
  email: string;
  department: string;
  role: string;
  status: string;
  joinedAt: string;
}

const SAMPLE_RECORDS: SampleUserRecord[] = [
  {
    id: 1,
    name: 'Aarav Sharma',
    email: 'aarav.sharma@example.com',
    department: 'Engineering',
    role: 'Backend Engineer',
    status: 'Active',
    joinedAt: '2026-01-15',
  },
  {
    id: 2,
    name: 'Maya Patel',
    email: 'maya.patel@example.com',
    department: 'Product',
    role: 'Product Manager',
    status: 'Active',
    joinedAt: '2026-02-10',
  },
  {
    id: 3,
    name: 'Liam Chen',
    email: 'liam.chen@example.com',
    department: 'Engineering',
    role: 'Platform Engineer',
    status: 'Active',
    joinedAt: '2026-04-03',
  },
  {
    id: 4,
    name: 'Sofia Rodriguez',
    email: 'sofia.rodriguez@example.com',
    department: 'Design',
    role: 'Product Designer',
    status: 'Inactive',
    joinedAt: '2026-06-21',
  },
  {
    id: 5,
    name: 'Noah Kim',
    email: 'noah.kim@example.com',
    department: 'Operations',
    role: 'Data Analyst',
    status: 'Active',
    joinedAt: '2026-09-12',
  },
  {
    id: 6,
    name: 'Elena Ivanova',
    email: 'elena.ivanova@example.com',
    department: 'Finance',
    role: 'Financial Controller',
    status: 'Active',
    joinedAt: '2026-11-05',
  },
];

/**
 * Isolated data retrieval service for report generation.
 * Uses a deterministic seeded dataset for v1 and can be replaced with a real
 * database/analytics query without changing generators or processors.
 */
@Injectable()
export class ReportDataService {
  getDataset(filters?: Record<string, unknown> | null): Promise<ReportDataset> {
    const startDate =
      typeof filters?.startDate === 'string' ? filters.startDate : null;
    const endDate =
      typeof filters?.endDate === 'string' ? filters.endDate : null;

    const filtered = SAMPLE_RECORDS.filter((record) => {
      if (startDate && record.joinedAt < startDate) {
        return false;
      }
      if (endDate && record.joinedAt > endDate) {
        return false;
      }
      return true;
    });

    const rows: ReportRow[] = filtered.map((record) => ({
      id: record.id,
      name: record.name,
      email: record.email,
      department: record.department,
      role: record.role,
      status: record.status,
      joinedAt: record.joinedAt,
    }));

    return Promise.resolve({
      columns: [
        'id',
        'name',
        'email',
        'department',
        'role',
        'status',
        'joinedAt',
      ],
      rows,
    });
  }
}
