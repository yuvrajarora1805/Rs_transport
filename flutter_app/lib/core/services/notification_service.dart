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
      ]);
      final unlocks = (res[0].data as List?) ?? [];
      final pending = res[1].data as Map<String, dynamic>? ?? {};
      final totalPending = (pending['totalPending'] as int?) ?? 0;
      if (unlocks.isNotEmpty && unlocks.length != _lastUnlockCount) {
        await showAlert(101, 'Manager Unlock Request', '${unlocks.length} manager(s) waiting for approval.');
      }
      if (totalPending > 0 && totalPending != _lastPendingCount) {
        await showAlert(102, 'Pending Approvals', '$totalPending entry(s) awaiting admin approval.');
      }
      _lastUnlockCount = unlocks.length;
      _lastPendingCount = totalPending;
      return unlocks.length + totalPending;
    } catch (_) {
      return 0;
    }
  }
}

