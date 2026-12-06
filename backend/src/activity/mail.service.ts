import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { ActivityService } from './activity.service';
import { WhatsappService } from './whatsapp.service';
import { DbService } from '../db/db.service';

@Injectable()
export class MailService implements OnModuleInit {
  private readonly logger = new Logger(MailService.name);
  private lastSentDate = '';

  constructor(
    private readonly activityService: ActivityService,
    private readonly whatsappService: WhatsappService,
    private readonly db: DbService,
  ) {}

  onModuleInit() {
    this.logger.log('MailService initialized (SMTP: mail.omvky.com:587, EOD scheduled at 19:00)');
    // Check every minute if it's 19:00 IST (7:00 PM) to send daily EOD summary
    setInterval(() => {
      const nowIst = new Date(Date.now() + 330 * 60 * 1000);
      const today = nowIst.toISOString().split('T')[0];
      if (nowIst.getUTCHours() === 19 && nowIst.getUTCMinutes() === 0 && this.lastSentDate !== today) {
        this.lastSentDate = today;
        this.sendEodEmail().catch((err) =>
          this.logger.warn(`Scheduled 7PM EOD email failed: ${err.message}`),
        );
      }
    }, 60 * 1000);
  }

  private createTransport() {
    const user = process.env.SMTP_USER || 'rs@omvky.com';
    const pass = process.env.SMTP_PASS || '33,bErgaRyaNdAlsablESSFEGURsOMernAl,?';
    const host = process.env.SMTP_HOST || 'mail.omvky.com';
    const port = parseInt(process.env.SMTP_PORT || '587', 10);
    return nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
      tls: { rejectUnauthorized: false },
      connectionTimeout: 90000,
      greetingTimeout: 90000,
      socketTimeout: 90000,
    });
  }

  async sendEodEmail(toEmail?: string) {
    const targetDate = new Date(Date.now() + 330 * 60 * 1000).toISOString().split('T')[0];
    const [disp, trips, sett, pay, alerts, dispatchBreakdown, tillDateTotals] = await Promise.all([
      this.db.query(
        'SELECT COUNT(*) as total_dispatches, COUNT(DISTINCT truck_id) as total_trucks FROM dispatches WHERE is_cancelled = false AND DATE(date) = ?',
        [targetDate],
      ),
      this.db.query(
        'SELECT COUNT(*) as total_trips, COUNT(DISTINCT party_id) as parties_done FROM trips WHERE DATE(COALESCE(unloading_date, created_at)) = ?',
        [targetDate],
      ),
      this.db.query(
        "SELECT COUNT(CASE WHEN status = 'PAID' THEN 1 END) as settled_count, COUNT(CASE WHEN status != 'PAID' THEN 1 END) as pending_settlements, COALESCE(SUM(outstanding), 0) as pending_amount FROM settlements WHERE DATE(created_at) = ?",
        [targetDate],
      ),
      this.db.query(
        'SELECT COALESCE(SUM(amount), 0) as payments_resolved FROM payments WHERE DATE(payment_date) = ?',
        [targetDate],
      ),
      this.activityService.getAlerts(),
      this.db.query(
        `SELECT s.name AS source_name, COALESCE(d.destination, 'Other') AS destination,
                COUNT(d.id) AS dispatch_count, COUNT(DISTINCT d.truck_id) AS truck_count,
                COALESCE(SUM(d.bales), 0) AS total_bales,
                COALESCE(SUM(tr.net_weight), 0) AS total_weight_mt
         FROM dispatches d
         JOIN sources s ON d.source_id = s.id
         LEFT JOIN trips tr ON tr.dispatch_id = d.id
         WHERE d.is_cancelled = false AND DATE(d.date) = ?
         GROUP BY s.name, COALESCE(d.destination, 'Other')
         ORDER BY s.name ASC, total_bales DESC`,
        [targetDate],
      ),
      this.db.query(
        `SELECT s.name AS source_name,
                COALESCE(SUM(d.bales), 0) AS total_bales_till_date,
                COALESCE(SUM(tr.net_weight), 0) AS total_weight_till_date
         FROM dispatches d
         JOIN sources s ON d.source_id = s.id
         LEFT JOIN trips tr ON tr.dispatch_id = d.id
         WHERE d.is_cancelled = false
         GROUP BY s.name`,
      ),
    ]);

    const dRow: any = disp.rows[0] || {};
    const tRow: any = trips.rows[0] || {};
    const sRow: any = sett.rows[0] || {};
    const pRow: any = pay.rows[0] || {};

    const html = `
      <div style="font-family:'Segoe UI',Arial,sans-serif;background:#f1f5f9;padding:24px;">
        <div style="max-width:640px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
          <div style="background:#1e3a8a;color:#ffffff;padding:20px 24px;">
            <h1 style="margin:0;font-size:20px;">RS Transport ERP — Daily EOD Summary</h1>
            <p style="margin:4px 0 0;font-size:13px;color:#bfdbfe;">Report Date: ${targetDate} • Automated 7:00 PM Digest</p>
          </div>
          <div style="padding:24px;">
            <table style="width:100%;border-collapse:collapse;margin-bottom:20px;">
              <tr>
                <td style="padding:10px;border:1px solid #e2e8f0;background:#f8fafc;"><b>Total Dispatches</b><br/><span style="font-size:18px;color:#1e40af;">${dRow.total_dispatches || 0}</span></td>
                <td style="padding:10px;border:1px solid #e2e8f0;background:#f8fafc;"><b>Trucks Dispatched</b><br/><span style="font-size:18px;color:#1e40af;">${dRow.total_trucks || 0}</span></td>
              </tr>
              <tr>
                <td style="padding:10px;border:1px solid #e2e8f0;"><b>Total Trips</b><br/><span style="font-size:18px;">${tRow.total_trips || 0}</span></td>
                <td style="padding:10px;border:1px solid #e2e8f0;"><b>Parties Done</b><br/><span style="font-size:18px;">${tRow.parties_done || 0}</span></td>
              </tr>
              <tr>
                <td style="padding:10px;border:1px solid #e2e8f0;background:#f0fdf4;"><b>Payments Resolved</b><br/><span style="font-size:18px;color:#15803d;">₹${pRow.payments_resolved || 0}</span></td>
                <td style="padding:10px;border:1px solid #e2e8f0;background:#fef2f2;"><b>Pending Payments</b><br/><span style="font-size:18px;color:#b91c1c;">₹${sRow.pending_amount || 0}</span></td>
              </tr>
              <tr>
                <td style="padding:10px;border:1px solid #e2e8f0;"><b>Settlements Completed</b><br/><span style="font-size:18px;">${sRow.settled_count || 0}</span></td>
                <td style="padding:10px;border:1px solid #e2e8f0;"><b>Pending Settlements</b><br/><span style="font-size:18px;color:#b45309;">${sRow.pending_settlements || 0}</span></td>
              </tr>
            </table>
            ${dispatchBreakdown.rows.length > 0 ? `
              <h3 style="margin:16px 0 8px;font-size:15px;color:#0f172a;">Today's Dispatches Breakdown</h3>
              <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:16px;">
                <tr style="background:#eff6ff;color:#1e3a8a;">
                  <th style="padding:7px;text-align:left;border:1px solid #e2e8f0;">Party / Source Loaded</th>
                  <th style="padding:7px;text-align:left;border:1px solid #e2e8f0;">Destination Place</th>
                  <th style="padding:7px;text-align:right;border:1px solid #e2e8f0;">Trucks</th>
                  <th style="padding:7px;text-align:right;border:1px solid #e2e8f0;">Bales</th>
                </tr>
                ${dispatchBreakdown.rows.map((r: any) => `<tr><td style="padding:6px;border:1px solid #e2e8f0;"><b>${r.source_name}</b></td><td style="padding:6px;border:1px solid #e2e8f0;">${r.destination}</td><td style="padding:6px;border:1px solid #e2e8f0;text-align:right;">${r.truck_count || 0}</td><td style="padding:6px;border:1px solid #e2e8f0;text-align:right;font-weight:bold;">${r.total_bales || 0}</td></tr>`).join('')}
              </table>
            ` : ''}
            <h3 style="margin:0 0 10px;font-size:15px;color:#0f172a;">Operational Alerts & Truck Details</h3>
            <table style="width:100%;border-collapse:collapse;margin-bottom:14px;">
              <tr><td style="padding:8px;border-bottom:1px solid #f1f5f9;">Dispatches Without Diesel Slip</td><td style="padding:8px;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:bold;color:#b45309;">${alerts.dispatchesWithoutFuel.length}</td></tr>
              <tr><td style="padding:8px;border-bottom:1px solid #f1f5f9;">Diesel Entries Without Dispatch</td><td style="padding:8px;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:bold;color:#b91c1c;">${alerts.fuelWithoutDispatch.length}</td></tr>
              <tr><td style="padding:8px;">Pending Pump Settlements</td><td style="padding:8px;text-align:right;font-weight:bold;color:#1e40af;">${alerts.pendingPumpSettlements.length}</td></tr>
            </table>
            ${alerts.dispatchesWithoutFuel.length > 0 ? `
              <h4 style="margin:12px 0 6px;font-size:13px;color:#b45309;">Dispatches Missing Diesel Slip</h4>
              <table style="width:100%;border-collapse:collapse;font-size:12px;">
                <tr style="background:#fef3c7;"><th style="padding:6px;text-align:left;">Truck No</th><th style="padding:6px;text-align:left;">Source</th><th style="padding:6px;text-align:left;">SR No</th></tr>
                ${alerts.dispatchesWithoutFuel.slice(0, 15).map((d: any) => `<tr><td style="padding:6px;border-bottom:1px solid #f1f5f9;"><b>${d.truck_no}</b></td><td style="padding:6px;border-bottom:1px solid #f1f5f9;">${d.source_name || '-'}</td><td style="padding:6px;border-bottom:1px solid #f1f5f9;">${d.sr_no || '-'}</td></tr>`).join('')}
              </table>
            ` : ''}
            ${alerts.fuelWithoutDispatch.length > 0 ? `
              <h4 style="margin:12px 0 6px;font-size:13px;color:#b91c1c;">Diesel Entries Without Active Dispatch</h4>
              <table style="width:100%;border-collapse:collapse;font-size:12px;">
                <tr style="background:#fee2e2;"><th style="padding:6px;text-align:left;">Truck No</th><th style="padding:6px;text-align:left;">Litres</th><th style="padding:6px;text-align:right;">Amount</th></tr>
                ${alerts.fuelWithoutDispatch.slice(0, 15).map((f: any) => `<tr><td style="padding:6px;border-bottom:1px solid #f1f5f9;"><b>${f.truck_no}</b></td><td style="padding:6px;border-bottom:1px solid #f1f5f9;">${f.litres || 0} L</td><td style="padding:6px;border-bottom:1px solid #f1f5f9;text-align:right;">₹${f.amount || 0}</td></tr>`).join('')}
              </table>
            ` : ''}
          </div>
          <div style="background:#f8fafc;padding:12px 24px;font-size:11px;color:#64748b;text-align:center;">
            RS Transport & Ranbir Logistics ERP • Automated System Notification
          </div>
        </div>
      </div>
    `;

    const transporter = this.createTransport();
    let recipients = toEmail || '';
    if (!recipients) {
      const emailRows = await this.db.query('SELECT email FROM notification_emails');
      const list = emailRows.rows.map((r: any) => r.email).filter(Boolean);
      recipients = list.length > 0 ? list.join(', ') : (process.env.ADMIN_EMAIL || 'rs@omvky.com');
    }
    await transporter.sendMail({
      from: `"RS Transport ERP" <${process.env.SMTP_USER || 'rs@omvky.com'}>`,
      to: recipients,
      subject: `RS Transport EOD Summary & Alerts — ${targetDate}`,
      html,
    });

    const tillDateMap: Record<string, { bales: number; weight: number }> = {};
    for (const row of tillDateTotals.rows as any[]) {
      tillDateMap[row.source_name] = {
        bales: Number(row.total_bales_till_date || 0),
        weight: Number(row.total_weight_till_date || 0),
      };
    }

    const partyGroups: Record<string, { destinations: { name: string; trucks: number }[]; trucks: number; bales: number; weight: number }> = {};
    for (const r of dispatchBreakdown.rows as any[]) {
      if (!partyGroups[r.source_name]) {
        partyGroups[r.source_name] = { destinations: [], trucks: 0, bales: 0, weight: 0 };
      }
      const trk = Number(r.truck_count || 0);
      partyGroups[r.source_name].destinations.push({ name: r.destination, trucks: trk });
      partyGroups[r.source_name].trucks += trk;
      partyGroups[r.source_name].bales += Number(r.total_bales || 0);
      partyGroups[r.source_name].weight += Number(r.total_weight_mt || 0);
    }

    const [yyyy, mm, dd] = targetDate.split('-');
    const displayDate = `${dd}/${mm}/${yyyy}`;

    await this.whatsappService.sendText(
      `📊 *RS Transport EOD Summary (${displayDate})*\nDispatches: ${dRow.total_dispatches || 0} (${dRow.total_trucks || 0} trucks)\nTrips: ${tRow.total_trips || 0} (${tRow.parties_done || 0} parties)\nPayments Resolved: ₹${pRow.payments_resolved || 0}\nPending Payments: ₹${sRow.pending_amount || 0}`,
    );

    for (const [partyName, g] of Object.entries(partyGroups)) {
      const till = tillDateMap[partyName] || { bales: g.bales, weight: g.weight };
      const destLines = g.destinations.map((d) => `${d.name}: ${String(d.trucks).padStart(2, '0')}`).join('\n');
      const msg = [
        `*Date ${displayDate}*`,
        `Big Bales`,
        `*Party Name:- ${partyName}*`,
        destLines,
        `No. of Vehicles Dispatched :- ${g.trucks}`,
        `No. of Bales :- ${g.bales}`,
        `Total bales Shifted till date :- ${till.bales}`,
        `Total weight shifted :- ${g.weight.toFixed(3)} MT`,
        `Total weight till date :- ${till.weight.toFixed(3)} MT`,
      ].join('\n');
      await this.whatsappService.sendText(msg);
    }


    const tillDateMap: Record<string, { bales: number; weight: number }> = {};
    for (const row of tillDateTotals.rows as any[]) {
      tillDateMap[row.source_name] = {
        bales: Number(row.total_bales_till_date || 0),
        weight: Number(row.total_weight_till_date || 0),
      };
    }

    const partyGroups: Record<string, { destinations: { name: string; trucks: number }[]; trucks: number; bales: number; weight: number }> = {};
    for (const r of dispatchBreakdown.rows as any[]) {
      if (!partyGroups[r.source_name]) {
        partyGroups[r.source_name] = { destinations: [], trucks: 0, bales: 0, weight: 0 };
      }
      const trk = Number(r.truck_count || 0);
      partyGroups[r.source_name].destinations.push({ name: r.destination, trucks: trk });
      partyGroups[r.source_name].trucks += trk;
      partyGroups[r.source_name].bales += Number(r.total_bales || 0);
      partyGroups[r.source_name].weight += Number(r.total_weight_mt || 0);
    }

    const [yyyy, mm, dd] = targetDate.split('-');
    const displayDate = `${dd}/${mm}/${yyyy}`;

    await this.whatsappService.sendText(
      `📊 *RS Transport EOD Summary (${displayDate})*\nDispatches: ${dRow.total_dispatches || 0} (${dRow.total_trucks || 0} trucks)\nTrips: ${tRow.total_trips || 0} (${tRow.parties_done || 0} parties)\nPayments Resolved: ₹${pRow.payments_resolved || 0}\nPending Payments: ₹${sRow.pending_amount || 0}`,
    );

    for (const [partyName, g] of Object.entries(partyGroups)) {
      const till = tillDateMap[partyName] || { bales: g.bales, weight: g.weight };
      const destLines = g.destinations.map((d) => `${d.name}: ${String(d.trucks).padStart(2, '0')}`).join('\n');
      const msg = [
        `*Date ${displayDate}*`,
        `Big Bales`,
        `*Party Name:- ${partyName}*`,
        destLines,
        `No. of Vehicles Dispatched :- ${g.trucks}`,
        `No. of Bales :- ${g.bales}`,
        `Total bales Shifted till date :- ${till.bales}`,
        `Total weight shifted :- ${g.weight.toFixed(3)} MT`,
        `Total weight till date :- ${till.weight.toFixed(3)} MT`,
      ].join('\n');
      await this.whatsappService.sendText(msg);
    }

    return { success: true, to: recipients, date: targetDate };
  }

  private async getRecipients(): Promise<string> {
    const emailRows = await this.db.query('SELECT email FROM notification_emails');
    const list = emailRows.rows.map((r: any) => r.email).filter(Boolean);
    return list.length > 0 ? list.join(', ') : (process.env.ADMIN_EMAIL || 'rs@omvky.com');
  }

  async sendDispatchNotification(dispatch: any) {
    try {
      const to = await this.getRecipients();
      const attachments: any[] = [];
      let slipHtml = '';
      if (dispatch?.slip_image && typeof dispatch.slip_image === 'string' && dispatch.slip_image.startsWith('data:')) {
        attachments.push({
          filename: `dispatch-slip-${dispatch.sr_no || dispatch.id}.png`,
          path: dispatch.slip_image,
          cid: 'dispatch-slip',
        });
        slipHtml = `<div style="margin-top:16px;"><p style="font-size:12px;font-weight:bold;color:#475569;margin-bottom:6px;">Attached Dispatch Slip:</p><img src="cid:dispatch-slip" style="max-width:100%;border-radius:8px;border:1px solid #e2e8f0;" /></div>`;
      }
      const html = `
        <div style="font-family:'Segoe UI',Arial,sans-serif;background:#f1f5f9;padding:24px;">
          <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
            <div style="background:#1e3a8a;color:#ffffff;padding:18px 24px;">
              <h2 style="margin:0;font-size:18px;">RS Transport ERP — New Dispatch Created</h2>
              <p style="margin:4px 0 0;font-size:12px;color:#bfdbfe;">SR No: ${dispatch.sr_no || '-'} • ${dispatch.truck_no || '-'}</p>
            </div>
            <div style="padding:20px 24px;">
              <table style="width:100%;border-collapse:collapse;font-size:13px;">
                <tr><td style="padding:8px;border-bottom:1px solid #f1f5f9;color:#64748b;">Truck No</td><td style="padding:8px;border-bottom:1px solid #f1f5f9;font-weight:bold;">${dispatch.truck_no || '-'}</td></tr>
                <tr><td style="padding:8px;border-bottom:1px solid #f1f5f9;color:#64748b;">Source</td><td style="padding:8px;border-bottom:1px solid #f1f5f9;">${dispatch.source_name || '-'}</td></tr>
                <tr><td style="padding:8px;border-bottom:1px solid #f1f5f9;color:#64748b;">Destination</td><td style="padding:8px;border-bottom:1px solid #f1f5f9;font-weight:bold;">${dispatch.destination || '-'}</td></tr>
                <tr><td style="padding:8px;border-bottom:1px solid #f1f5f9;color:#64748b;">Commodity & Bales</td><td style="padding:8px;border-bottom:1px solid #f1f5f9;">${dispatch.bales || 0} (${dispatch.material || 'Cotton Bales'})</td></tr>
                <tr><td style="padding:8px;color:#64748b;">Driver Mobile</td><td style="padding:8px;">${dispatch.mobile_no || dispatch.driver_mobile || '-'}</td></tr>
              </table>
              ${slipHtml}
            </div>
            <div style="background:#f8fafc;padding:12px 24px;font-size:11px;color:#64748b;text-align:center;">
              RS Transport & Ranbir Logistics ERP • Automated Dispatch Notification
            </div>
          </div>
        </div>
      `;
      const info = await this.createTransport().sendMail({
        from: `"RS Transport ERP" <${process.env.SMTP_USER || 'rs@omvky.com'}>`,
        to,
        subject: `New Dispatch: ${dispatch.truck_no || 'Truck'} → ${dispatch.destination || '-'} (SR ${dispatch.sr_no || '-'})`,
        html,
        attachments,
      });
      this.logger.log(`Dispatch email sent to ${to}: ${info.messageId}`);
      this.whatsappService.sendText(
        `🚛 *New Dispatch Created*\nTruck: ${dispatch.truck_no || '-'}\nSource: ${dispatch.source_name || '-'}\nDestination: ${dispatch.destination || '-'}\nSR No: ${dispatch.sr_no || '-'}\nBales: ${dispatch.bales || 0} (${dispatch.material || 'Cotton Bales'})`,
      );
    } catch (err: any) {
      this.logger.warn(`Dispatch email failed: ${err.message}`);
    }
  }

  async sendUnlockRequestEmail(username: string, reason?: string) {
    try {
      const to = await this.getRecipients();
      const appUrl = (process.env.FRONTEND_URL || 'https://rs.omvky.com').replace(/\/+$/, '');
      await this.createTransport().sendMail({
        from: `"RS Transport ERP" <${process.env.SMTP_USER || 'rs@omvky.com'}>`,
        to,
        subject: `Manager Unlock Request: @${username}`,
        html: `<div style="font-family:Segoe UI,Arial,sans-serif;padding:16px;"><h3>Manager Access Unlock Request</h3><p>Manager <b>@${username}</b> requested dashboard access.</p><p><b>Reason:</b> ${reason || 'Outside office hours'}</p><p style="margin-top:16px;"><a href="${appUrl}/approvals" style="display:inline-block;padding:10px 18px;background:#1d4ed8;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:bold;">Review & Approve Request →</a></p></div>`,
      });
    } catch (err: any) {
      this.logger.warn(`Unlock request email failed: ${err.message}`);
    }
  }

  async sendTripNotification(trip: any) {
    try {
      const to = await this.getRecipients();
      const attachments: any[] = [];
      let slipHtml = '';
      if (trip?.slip_image && typeof trip.slip_image === 'string' && trip.slip_image.startsWith('data:')) {
        attachments.push({ filename: `trip-slip-${trip.trip_no || trip.id}.png`, path: trip.slip_image, cid: 'trip-slip' });
        slipHtml = `<div style="margin-top:12px;"><img src="cid:trip-slip" style="max-width:100%;border-radius:8px;border:1px solid #e2e8f0;" /></div>`;
      }
      await this.createTransport().sendMail({
        from: `"RS Transport ERP" <${process.env.SMTP_USER || 'rs@omvky.com'}>`,
        to,
        subject: `New Trip Recorded: ${trip.trip_no || '-'} (${trip.truck_no || '-'})`,
        html: `<div style="font-family:Segoe UI,Arial,sans-serif;background:#f1f5f9;padding:24px;"><div style="max-width:600px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;"><div style="background:#1e3a8a;color:#fff;padding:16px 24px;"><h2 style="margin:0;font-size:18px;">RS Transport ERP — New Trip Recorded</h2></div><div style="padding:20px 24px;"><p><b>Trip No:</b> ${trip.trip_no || '-'}<br/><b>Truck:</b> ${trip.truck_no || '-'}<br/><b>Net Weight:</b> ${trip.net_weight || 0} MT<br/><b>Gross Freight:</b> ₹${trip.gross_freight || 0}</p>${slipHtml}</div></div></div>`,
        attachments,
      });
    } catch (err: any) {
      this.logger.warn(`Trip email failed: ${err.message}`);
    }
  }

  async sendSettlementNotification(settlement: any) {
    try {
      const to = await this.getRecipients();
      await this.createTransport().sendMail({
        from: `"RS Transport ERP" <${process.env.SMTP_USER || 'rs@omvky.com'}>`,
        to,
        subject: `Settlement Created: ₹${settlement.net_payable || 0} (${settlement.status || 'UNPAID'})`,
        html: `<div style="font-family:Segoe UI,Arial,sans-serif;background:#f1f5f9;padding:24px;"><div style="max-width:600px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;"><div style="background:#1e3a8a;color:#fff;padding:16px 24px;"><h2 style="margin:0;font-size:18px;">RS Transport ERP — Freight Settlement</h2></div><div style="padding:20px 24px;"><p><b>Gross Freight:</b> ₹${settlement.gross_freight || 0}<br/><b>Diesel Deducted:</b> ₹${settlement.diesel_amount || 0}<br/><b>Net Payable:</b> ₹${settlement.net_payable || 0}<br/><b>Status:</b> ${settlement.status || 'UNPAID'}</p></div></div></div>`,
      });
    } catch (err: any) {
      this.logger.warn(`Settlement email failed: ${err.message}`);
    }
  }

  async sendPaymentNotification(payment: any) {
    try {
      const to = await this.getRecipients();
      await this.createTransport().sendMail({
        from: `"RS Transport ERP" <${process.env.SMTP_USER || 'rs@omvky.com'}>`,
        to,
        subject: `Payment Disbursed: ₹${payment.amount || 0} (${payment.payment_mode || 'NEFT'})`,
        html: `<div style="font-family:Segoe UI,Arial,sans-serif;background:#f1f5f9;padding:24px;"><div style="max-width:600px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;"><div style="background:#15803d;color:#fff;padding:16px 24px;"><h2 style="margin:0;font-size:18px;">RS Transport ERP — Payment Disbursed</h2></div><div style="padding:20px 24px;"><p><b>Amount Paid:</b> ₹${payment.amount || 0}<br/><b>Mode:</b> ${payment.payment_mode || '-'}<br/><b>Ref / UTR:</b> ${payment.ref_no || '-'}<br/><b>Payee:</b> ${payment.paid_to || '-'}</p></div></div></div>`,
      });
    } catch (err: any) {
      this.logger.warn(`Payment email failed: ${err.message}`);
    }
  }

  async sendPartyMismatchAlert(data: { tripNo: string; bookingSource: string; unloadingParty: string }) {
    try {
      const to = await this.getRecipients();
      const html = `
        <div style="font-family:'Segoe UI',Arial,sans-serif;background:#fff1f2;padding:24px;">
          <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:2px solid #fda4af;">
            <div style="background:#be123c;color:#ffffff;padding:18px 24px;">
              <h2 style="margin:0;font-size:18px;">⚠️ Party Mismatch Alert — Trip #${data.tripNo}</h2>
              <p style="margin:4px 0 0;font-size:12px;color:#ffe4e6;">Booking Source does not match Unloading Party</p>
            </div>
            <div style="padding:20px 24px;">
              <table style="width:100%;border-collapse:collapse;font-size:14px;">
                <tr><td style="padding:8px;border-bottom:1px solid #ffe4e6;color:#64748b;">Trip No</td><td style="padding:8px;border-bottom:1px solid #ffe4e6;font-weight:bold;color:#be123c;">#${data.tripNo}</td></tr>
                <tr><td style="padding:8px;border-bottom:1px solid #ffe4e6;color:#64748b;">Booking Source (Dispatch)</td><td style="padding:8px;border-bottom:1px solid #ffe4e6;font-weight:bold;">${data.bookingSource}</td></tr>
                <tr><td style="padding:8px;color:#64748b;">Unloading Party (Trip)</td><td style="padding:8px;font-weight:bold;color:#be123c;">${data.unloadingParty}</td></tr>
              </table>
            </div>
            <div style="background:#fff1f2;padding:12px 24px;font-size:11px;color:#9f1239;text-align:center;">
              RS Transport ERP • Instant Party Mismatch Alert
            </div>
          </div>
        </div>
      `;
      const info = await this.createTransport().sendMail({
        from: `"RS Transport ERP" <${process.env.SMTP_USER || 'rs@omvky.com'}>`,
        to,
        subject: `⚠️ Party Mismatch Alert: Trip #${data.tripNo} (${data.bookingSource} ≠ ${data.unloadingParty})`,
        html,
      });
      this.logger.log(`Party mismatch email sent to ${to}: ${info.messageId}`);
      await this.whatsappService.sendText(
        `⚠️ *Party Mismatch Alert*\nTrip No: *#${data.tripNo}*\nBooking Source: ${data.bookingSource}\nUnloading Party: *${data.unloadingParty}*\nPlease review in Approvals / Alerts.`,
      );
    } catch (err: any) {
      this.logger.warn(`Party mismatch alert failed: ${err.message}`);
    }
  }

  async sendBalesMismatchAlert(data: { tripNo: string; truckNo: string; loadedBales: number; unloadedBales: number }) {
    try {
      const to = await this.getRecipients();
      const html = `
        <div style="font-family:'Segoe UI',Arial,sans-serif;background:#fef3c7;padding:24px;">
          <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:2px solid #f59e0b;">
            <div style="background:#b45309;color:#ffffff;padding:18px 24px;">
              <h2 style="margin:0;font-size:18px;">⚠️ Bales Mismatch Alert — Trip #${data.tripNo}</h2>
              <p style="margin:4px 0 0;font-size:12px;color:#fde68a;">Loaded bales ≠ Unloaded bales</p>
            </div>
            <div style="padding:20px 24px;">
              <table style="width:100%;border-collapse:collapse;font-size:14px;">
                <tr><td style="padding:8px;border-bottom:1px solid #fef3c7;color:#64748b;">Trip No</td><td style="padding:8px;border-bottom:1px solid #fef3c7;font-weight:bold;color:#b45309;">#${data.tripNo}</td></tr>
                <tr><td style="padding:8px;border-bottom:1px solid #fef3c7;color:#64748b;">Truck</td><td style="padding:8px;border-bottom:1px solid #fef3c7;font-weight:bold;">${data.truckNo}</td></tr>
                <tr><td style="padding:8px;border-bottom:1px solid #fef3c7;color:#64748b;">Loaded Bales (Dispatch)</td><td style="padding:8px;border-bottom:1px solid #fef3c7;font-weight:bold;">${data.loadedBales}</td></tr>
                <tr><td style="padding:8px;color:#64748b;">Unloaded Bales (Trip)</td><td style="padding:8px;font-weight:bold;color:#b45309;">${data.unloadedBales}</td></tr>
              </table>
            </div>
            <div style="background:#fef3c7;padding:12px 24px;font-size:11px;color:#92400e;text-align:center;">
              RS Transport ERP • Instant Bales Mismatch Alert
            </div>
          </div>
        </div>
      `;
      await this.createTransport().sendMail({
        from: `"RS Transport ERP" <${process.env.SMTP_USER || 'rs@omvky.com'}>`,
        to,
        subject: `⚠️ Bales Mismatch: Trip #${data.tripNo} (${data.truckNo}) — Loaded ${data.loadedBales} ≠ Unloaded ${data.unloadedBales}`,
        html,
      });
      await this.whatsappService.sendText(
        `⚠️ *Bales Mismatch Alert*\nTrip: *#${data.tripNo}*\nTruck: ${data.truckNo}\nLoaded: ${data.loadedBales}\nUnloaded: *${data.unloadedBales}*\nPlease verify.`,
      );
    } catch (err: any) {
      this.logger.warn(`Bales mismatch alert failed: ${err.message}`);
    }
  }

  async sendFuelWithoutDispatchAlert(data: { truckNo: string; litres?: number | null; amount: number; date: string }) {
    try {
      const to = await this.getRecipients();
      const html = `
        <div style="font-family:'Segoe UI',Arial,sans-serif;background:#fff1f2;padding:24px;">
          <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:2px solid #fda4af;">
            <div style="background:#be123c;color:#ffffff;padding:18px 24px;">
              <h2 style="margin:0;font-size:18px;">⚠️ Diesel Without Dispatch Alert — ${data.truckNo}</h2>
              <p style="margin:4px 0 0;font-size:12px;color:#ffe4e6;">Fuel issued without an active dispatch</p>
            </div>
            <div style="padding:20px 24px;">
              <table style="width:100%;border-collapse:collapse;font-size:14px;">
                <tr><td style="padding:8px;border-bottom:1px solid #ffe4e6;color:#64748b;">Truck No</td><td style="padding:8px;border-bottom:1px solid #ffe4e6;font-weight:bold;color:#be123c;">${data.truckNo}</td></tr>
                <tr><td style="padding:8px;border-bottom:1px solid #ffe4e6;color:#64748b;">Date</td><td style="padding:8px;border-bottom:1px solid #ffe4e6;">${data.date}</td></tr>
                <tr><td style="padding:8px;border-bottom:1px solid #ffe4e6;color:#64748b;">Litres</td><td style="padding:8px;border-bottom:1px solid #ffe4e6;">${data.litres || '-'} L</td></tr>
                <tr><td style="padding:8px;color:#64748b;">Amount</td><td style="padding:8px;font-weight:bold;color:#be123c;">₹${data.amount}</td></tr>
              </table>
              <p style="margin-top:16px;"><a href="${(process.env.FRONTEND_URL || 'https://rs.omvky.com').replace(/\/+$/, '')}/approvals" style="display:inline-block;padding:10px 18px;background:#be123c;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:bold;">View in Approvals & Alerts →</a></p>
            </div>
          </div>
        </div>
      `;
      await this.createTransport().sendMail({
        from: `"RS Transport ERP" <${process.env.SMTP_USER || 'rs@omvky.com'}>`,
        to,
        subject: `⚠️ Diesel Without Dispatch: ${data.truckNo} (₹${data.amount})`,
        html,
      });
      await this.whatsappService.sendText(
        `⚠️ *Diesel Without Dispatch Alert*\nTruck: *${data.truckNo}*\nAmount: *₹${data.amount}*\nLitres: ${data.litres || '-'} L\nDate: ${data.date}\nNo active dispatch found for this truck.`,
      );
    } catch (err: any) {
      this.logger.warn(`Fuel without dispatch alert failed: ${err.message}`);
    }
  }
}

