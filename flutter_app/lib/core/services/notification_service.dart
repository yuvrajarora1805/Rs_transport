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
    try {
      final dio = ApiClient().dio;
      final res = await Future.wait([
        dio.get('/auth/access-requests'),
        dio.get('/approvals/pending'),
        dio.get('/alerts'),
        dio.get('/dispatches'),
      ]);
      final unlocks = (res[0].data as List?) ?? [];
      final pending = res[1].data as Map<String, dynamic>? ?? {};
      final totalPending = (pending['totalPending'] as int?) ?? 0;
      final alerts = res[2].data as Map<String, dynamic>? ?? {};
      final totalAlerts = ((alerts['fuelWithoutDispatch'] as List?)?.length ?? 0) +
          ((alerts['partyMismatch'] as List?)?.length ?? 0) +
          ((alerts['balesMismatch'] as List?)?.length ?? 0);
      final dispatches = (res[3].data as List?) ?? [];

      if (unlocks.isNotEmpty && unlocks.length != _lastUnlockCount) {
        await showAlert(101, 'Manager Unlock Request', '${unlocks.length} manager(s) waiting for approval.');
      }
      if (totalPending > 0 && totalPending != _lastPendingCount) {
        await showAlert(102, 'Pending Approvals', '$totalPending entry(s) awaiting admin approval.');
      }
      if (_lastDispatchCount >= 0 && dispatches.length > _lastDispatchCount) {
        await showAlert(103, 'New Dispatch Created', 'A new dispatch entry was recorded.');
      }
      if (_lastAlertCount >= 0 && totalAlerts > _lastAlertCount) {
        await showAlert(104, 'New ERP Alert', 'Check Notifications & Alerts ($totalAlerts active).');
      }
      _lastUnlockCount = unlocks.length;
      _lastPendingCount = totalPending;
      _lastDispatchCount = dispatches.length;
      _lastAlertCount = totalAlerts;
      return unlocks.length + totalPending;
    } catch (_) {
      return 0;
    }
  }
}

