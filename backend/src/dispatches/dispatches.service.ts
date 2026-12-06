import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { DbService } from '../db/db.service';
import { ActivityService } from '../activity/activity.service';
import { MailService } from '../activity/mail.service';
import { CreateDispatchDto } from './dto/create-dispatch.dto';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class DispatchesService {
  constructor(
    private db: DbService,
    private activityService: ActivityService,
    private mailService: MailService,
  ) {}

  private async checkDuplicateSrNo(srNo?: string, companyCode?: string) {
    if (!srNo || !srNo.trim()) return;
    const trimmed = srNo.trim();
    const existing = await this.db.query(
      'SELECT id FROM dispatches WHERE sr_no = ? AND company_code = ? AND is_cancelled = false LIMIT 1',
      [trimmed, companyCode || 'RS_TRANSPORT'],
    );
    if (existing.rows.length > 0) {
      throw new ConflictException(
        `Invoice / SR Number "${trimmed}" already exists. Please use a unique invoice / SR number.`,
      );
    }
  }

  async create(dto: CreateDispatchDto, user?: any) {
    await this.checkDuplicateSrNo(dto.srNo, dto.companyCode);
    const created = await this.insertSingleDispatch(dto, user);
    await this.activityService.logAction(user, 'CREATE', 'dispatches', created.id, `Created dispatch ${dto.srNo || ''}`);
    if (created) this.mailService.sendDispatchNotification(created);
    return created;
  }

  async createMultiple(dtos: CreateDispatchDto[], user?: any) {
    if (dtos.length === 0) return [];
    // Verify invoice / SR number uniqueness once for the whole multi-truck batch
    await this.checkDuplicateSrNo(dtos[0].srNo, dtos[0].companyCode);
    const results = [];
    for (const dto of dtos) {
      results.push(await this.insertSingleDispatch(dto, user));
    }
    await this.activityService.logAction(user, 'CREATE', 'dispatches', results[0]?.id, `Created ${results.length} dispatches`);
    for (const r of results) {
      if (r) this.mailService.sendDispatchNotification(r);
    }
    return results;
  }

  private async insertSingleDispatch(dto: CreateDispatchDto, user?: any) {
    const truck = await this.db.query('SELECT id FROM trucks WHERE id = ?', [dto.truckId]);
    if (truck.rows.length === 0) {
      throw new NotFoundException(`Truck with ID ${dto.truckId} not found`);
    }

    const id = uuidv4();
    const companyCode = dto.companyCode || 'RS_TRANSPORT';
    const material = dto.material || 'Cotton Bales';
    const insertSql = `INSERT INTO dispatches (id, sr_no, date, truck_id, source_id, bales, destination, remarks, driver_mobile, company_code, slip_image, material, loading_place)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
    const insertParams = [
      id,
      dto.srNo ? dto.srNo.trim() : null,
      new Date(dto.date),
      dto.truckId,
      dto.sourceId,
      dto.bales || null,
      dto.destination || null,
      dto.remarks || null,
      dto.driverMobile || null,
      companyCode,
      dto.slipImage || null,
      material,
      dto.loadingPlace || null,
    ];

    try {
      await this.db.query(insertSql, insertParams);
    } catch (err: any) {
      if (err?.code === 'ER_BAD_FIELD_ERROR' || err?.message?.includes('Unknown column')) {
        try {
          await this.db.rawQuery("ALTER TABLE dispatches ADD COLUMN company_code VARCHAR(30) NOT NULL DEFAULT 'RS_TRANSPORT'");
          await this.db.rawQuery('ALTER TABLE dispatches ADD COLUMN driver_mobile VARCHAR(20) NULL');
          await this.db.rawQuery('ALTER TABLE dispatches ADD COLUMN slip_image LONGTEXT NULL');
          await this.db.rawQuery("ALTER TABLE dispatches ADD COLUMN material VARCHAR(100) NOT NULL DEFAULT 'Cotton Bales'");
          await this.db.query(insertSql, insertParams);
        } catch {
          await this.db.query(
            `INSERT INTO dispatches (id, sr_no, date, truck_id, source_id, bales, destination, remarks)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              id,
              dto.srNo ? dto.srNo.trim() : null,
              new Date(dto.date),
              dto.truckId,
              dto.sourceId,
              dto.bales || null,
              dto.destination || null,
              dto.remarks || null,
            ],
          );
        }
      } else {
        throw err;
      }
    }

    if (user?.role === 'MANAGER') {
      await this.db.query(
        'UPDATE dispatches SET approval_status = ?, created_by = ? WHERE id = ?',
        ['APPROVED', user.id || null, id],
      );
    }

    const res = await this.db.query(
      `SELECT d.*, t.truck_no, s.name as source_name, t.mobile_no as truck_mobile_no
       FROM dispatches d
       JOIN trucks t ON d.truck_id = t.id
       JOIN sources s ON d.source_id = s.id
       WHERE d.id = ?`,
      [id],
    );
    const row = res.rows[0] as any;
    return row ? { ...row, mobile_no: row.driver_mobile || row.truck_mobile_no } : null;
  }

  async findAll(sourceId?: string, truckId?: string, companyCode?: string, user?: any) {
    await this.activityService.logAction(user, 'VIEW', 'dispatches', undefined, 'Viewed Dispatches (Today & Yesterday)');
    let sql = `
      SELECT d.*, t.truck_no, t.owner_name, t.mobile_no as truck_mobile_no,
             s.name as source_name,
             trp.id as trip_id,
             trp.trip_no,
             trp.net_weight as loaded_weight
      FROM dispatches d
      JOIN trucks t ON d.truck_id = t.id
      JOIN sources s ON d.source_id = s.id
      LEFT JOIN trips trp ON trp.dispatch_id = d.id
      WHERE d.is_cancelled = false AND COALESCE(d.approval_status, 'APPROVED') != 'REJECTED'
    `;
    const params: any[] = [];

    if (user?.role === 'MANAGER') {
      sql += ` AND DATE(d.date) >= DATE_SUB(CURDATE(), INTERVAL 1 DAY)`;
    }

    if (sourceId) {
      params.push(sourceId);
      sql += ` AND d.source_id = ?`;
    }
    if (truckId) {
      params.push(truckId);
      sql += ` AND d.truck_id = ?`;
    }
    if (companyCode && companyCode !== 'ALL') {
      params.push(companyCode);
      sql += ` AND d.company_code = ?`;
    }

    sql += ` ORDER BY d.date DESC, d.created_at DESC`;
    const res = await this.db.query(sql, params);
    return res.rows.map((r: any) => ({
      ...r,
      mobile_no: r.driver_mobile || r.truck_mobile_no,
    }));
  }

  async getCustomProducts() {
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS custom_products (
        id VARCHAR(36) PRIMARY KEY,
        name VARCHAR(100) NOT NULL UNIQUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    const res = await this.db.query('SELECT name FROM custom_products ORDER BY name ASC');
    return res.rows.map((r: any) => r.name);
  }

  async addCustomProduct(name: string) {
    const trimmed = (name || '').trim();
    if (!trimmed) return { success: false };
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS custom_products (
        id VARCHAR(36) PRIMARY KEY,
        name VARCHAR(100) NOT NULL UNIQUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await this.db.query(
      'INSERT IGNORE INTO custom_products (id, name) VALUES (?, ?)',
      [uuidv4(), trimmed],
    );
    return { success: true, name: trimmed };
  }

  async getLoadingPlaces() {
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS loading_places (
        id VARCHAR(36) PRIMARY KEY,
        name VARCHAR(150) NOT NULL UNIQUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    const res = await this.db.query('SELECT id, name FROM loading_places ORDER BY name ASC');
    return res.rows;
  }

  async addLoadingPlace(name: string) {
    const trimmed = (name || '').trim();
    if (!trimmed) return { success: false };
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS loading_places (
        id VARCHAR(36) PRIMARY KEY,
        name VARCHAR(150) NOT NULL UNIQUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    const id = uuidv4();
    await this.db.query('INSERT IGNORE INTO loading_places (id, name) VALUES (?, ?)', [id, trimmed]);
    return { success: true, id, name: trimmed };
  }

  async updateLoadingPlace(id: string, name: string) {
    const trimmed = (name || '').trim();
    if (!trimmed) return { success: false };
    await this.db.query('UPDATE loading_places SET name = ? WHERE id = ?', [trimmed, id]);
    return { success: true, id, name: trimmed };
  }

  async removeLoadingPlace(id: string) {
    await this.db.query('DELETE FROM loading_places WHERE id = ?', [id]);
    return { success: true, id };
  }

  async getLinkedEntries(id: string) {
    const trips = await this.db.query('SELECT id, trip_no FROM trips WHERE dispatch_id = ?', [id]);
    const tripIds = trips.rows.map((t: any) => t.id);
    let fuelCount = 0;
    let settlementCount = 0;
    if (tripIds.length > 0) {
      const ph = tripIds.map(() => '?').join(',');
      const [fRes, sRes] = await Promise.all([
        this.db.query(`SELECT COUNT(*) AS cnt FROM fuel_transactions WHERE trip_id IN (${ph})`, tripIds),
        this.db.query(`SELECT COUNT(*) AS cnt FROM settlements WHERE trip_id IN (${ph})`, tripIds),
      ]);
      fuelCount = Number(fRes.rows[0]?.cnt || 0);
      settlementCount = Number(sRes.rows[0]?.cnt || 0);
    }
    return {
      trips: trips.rows,
      tripCount: trips.rows.length,
      fuelCount,
      settlementCount,
    };
  }

  async remove(id: string) {
    const dispatch = await this.db.query('SELECT * FROM dispatches WHERE id = ?', [id]);
    if (dispatch.rows.length === 0) {
      throw new NotFoundException(`Dispatch ${id} not found`);
    }
    const trips = await this.db.query('SELECT id FROM trips WHERE dispatch_id = ?', [id]);
    const tripIds = trips.rows.map((t: any) => t.id);
    if (tripIds.length > 0) {
      const ph = tripIds.map(() => '?').join(',');
      await this.db.query(`DELETE FROM payments WHERE settlement_id IN (SELECT id FROM settlements WHERE trip_id IN (${ph}))`, tripIds);
      await this.db.query(`DELETE FROM settlements WHERE trip_id IN (${ph})`, tripIds);
      await this.db.query(`DELETE FROM advances WHERE trip_id IN (${ph})`, tripIds);
      await this.db.query(`DELETE FROM fuel_transactions WHERE trip_id IN (${ph})`, tripIds);
      await this.db.query(`DELETE FROM trips WHERE id IN (${ph})`, tripIds);
    }
    await this.db.query('DELETE FROM dispatches WHERE id = ?', [id]);
    return { success: true, message: 'Dispatch and all linked entries deleted' };
  }
}
