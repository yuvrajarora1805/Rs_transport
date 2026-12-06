import 'dart:async';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:permission_handler/permission_handler.dart';
import '../api/api_client.dart';

class NotificationService {
  static final NotificationService _instance = NotificationService._internal();
  factory NotificationService() => _instance;
  NotificationService._internal();

  final FlutterLocalNotificationsPlugin _plugin = FlutterLocalNotificationsPlugin();
  bool _initialized = false;
  Timer? _pollTimer;
  int _lastUnlockCount = -1;
  int _lastPendingCount = -1;
  int _lastDispatchCount = -1;
  int _lastAlertCount = -1;

  void startPolling() {
    _pollTimer?.cancel();
    _pollTimer = Timer.periodic(const Duration(seconds: 3), (_) => checkAndNotify());
  }

  void stopPolling() {
    _pollTimer?.cancel();
    _pollTimer = null;
  }

  Future<void> initAndRequestPermission() async {
    if (_initialized) return;
    const androidInit = AndroidInitializationSettings('@mipmap/ic_launcher');
    await _plugin.initialize(const InitializationSettings(android: androidInit));
    final androidPlugin = _plugin.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>();
    await androidPlugin?.requestNotificationsPermission();
    await androidPlugin?.createNotificationChannel(
      const AndroidNotificationChannel(
        'rs_erp_approvals',
        'Approvals & Alerts',
        description: 'Manager unlock requests and ERP alerts',
        importance: Importance.high,
      ),
    );
    await Permission.notification.request();
    await Permission.ignoreBatteryOptimizations.request();
    _initialized = true;
  }

  Future<void> showAlert(int id, String title, String body) async {
    if (!_initialized) await initAndRequestPermission();
    const details = NotificationDetails(
      android: AndroidNotificationDetails(
        'rs_erp_approvals',
        'Approvals & Alerts',
        channelDescription: 'Manager unlock requests and ERP alerts',
        importance: Importance.high,
        priority: Priority.high,
      ),
    );
    await _plugin.show(id, title, body, details);
  }

  Future<int> checkAndNotify() async {
    final dio = ApiClient().dio;
    int unlocksCount = 0;
    int totalPending = 0;

    try {
      final r0 = await dio.get('/auth/access-requests');
      final unlocks = (r0.data as List?) ?? [];
      unlocksCount = unlocks.length;
      if (unlocksCount > 0 && unlocksCount != _lastUnlockCount) {
        final latest = unlocks.first as Map<String, dynamic>;
        await showAlert(
          101,
          '🔐 Unlock Request: @${latest['username'] ?? 'manager'}',
          '${latest['reason'] ?? 'Dashboard access requested'} ($unlocksCount pending)',
        );
      }
      _lastUnlockCount = unlocksCount;
    } catch (_) {}

    try {
      final r1 = await dio.get('/approvals/pending');
      final pending = r1.data as Map<String, dynamic>? ?? {};
      totalPending = (pending['totalPending'] as int?) ?? 0;
      if (totalPending > 0 && totalPending != _lastPendingCount) {
        await showAlert(102, 'Pending Approvals', '$totalPending entry(s) awaiting admin approval.');
      }
      _lastPendingCount = totalPending;
    } catch (_) {}

    try {
      final r2 = await dio.get('/alerts');
      final alerts = r2.data as Map<String, dynamic>? ?? {};
      final totalAlerts = ((alerts['fuelWithoutDispatch'] as List?)?.length ?? 0) +
          ((alerts['partyMismatch'] as List?)?.length ?? 0) +
          ((alerts['balesMismatch'] as List?)?.length ?? 0);
      if (_lastAlertCount >= 0 && totalAlerts > _lastAlertCount) {
        final fNoD = (alerts['fuelWithoutDispatch'] as List?) ?? [];
        final pMis = (alerts['partyMismatch'] as List?) ?? [];
        final bMis = (alerts['balesMismatch'] as List?) ?? [];
        String detail = '$totalAlerts active alert(s)';
        if (fNoD.isNotEmpty) {
          detail = 'Diesel without dispatch: ${fNoD.first['truck_no']} (₹${fNoD.first['amount']})';
        } else if (pMis.isNotEmpty) {
          detail = 'Party mismatch: Trip #${pMis.first['trip_no']} (${pMis.first['truck_no']})';
        } else if (bMis.isNotEmpty) {
          detail = 'Bales mismatch: Trip #${bMis.first['trip_no']} (${bMis.first['loaded_bales']} ≠ ${bMis.first['unloaded_bales']})';
        }
        await showAlert(104, '⚠️ ERP Alert ($totalAlerts)', detail);
      }
      _lastAlertCount = totalAlerts;
    } catch (_) {}

    try {
      final r3 = await dio.get('/dispatches');
      final dispatches = (r3.data as List?) ?? [];
      if (_lastDispatchCount >= 0 && dispatches.length > _lastDispatchCount && dispatches.isNotEmpty) {
        final d = dispatches.first as Map<String, dynamic>;
        await showAlert(
          103,
          '🚛 New Dispatch: ${d['truck_no'] ?? 'Truck'}',
          '${d['source_name'] ?? '-'} → ${d['destination'] ?? '-'} • ${d['bales'] ?? 0} bales',
        );
      }
      _lastDispatchCount = dispatches.length;
    } catch (_) {}

    return unlocksCount + totalPending;
  }
}

