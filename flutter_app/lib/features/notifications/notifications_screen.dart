import 'package:flutter/material.dart';
import '../../core/api/api_client.dart';

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  final _dio = ApiClient().dio;
  bool _loading = true;
  Map<String, dynamic> _alerts = {};

  @override
  void initState() {
    super.initState();
    _loadAlerts();
  }

  Future<void> _loadAlerts() async {
    setState(() => _loading = true);
    try {
      final res = await _dio.get('/alerts');
      if (mounted) setState(() => _alerts = Map<String, dynamic>.from(res.data ?? {}));
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _resolvePartyMismatch(String tripId) async {
    await _dio.post('/activity/alerts/resolve-party-mismatch/$tripId');
    await _loadAlerts();
  }

  @override
  Widget build(BuildContext context) {
    final fuelNoDisp = (_alerts['fuelWithoutDispatch'] as List?) ?? [];
    final dispNoFuel = (_alerts['dispatchesWithoutFuel'] as List?) ?? [];
    final partyMismatch = (_alerts['partyMismatch'] as List?) ?? [];
    final balesMismatch = (_alerts['balesMismatch'] as List?) ?? [];

    return Scaffold(
      appBar: AppBar(title: const Text('Alerts & Notifications')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _loadAlerts,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  _buildSection('Diesel Without Dispatch', Colors.red, fuelNoDisp.map((f) => ListTile(
                    title: Text('${f['truck_no']} • ₹${f['amount']}'),
                    subtitle: Text('Date: ${f['date']}'),
                  )).toList()),
                  _buildSection('Dispatches Without Diesel', Colors.amber.shade800, dispNoFuel.map((d) => ListTile(
                    title: Text('${d['truck_no']} • ${d['source_name'] ?? '-'}'),
                    subtitle: Text('SR: ${d['sr_no'] ?? '-'}'),
                  )).toList()),
                  _buildSection('Party Mismatch', Colors.deepOrange, partyMismatch.map((m) => ListTile(
                    title: Text('Trip #${m['trip_no']} (${m['truck_no']})'),
                    subtitle: Text('${m['booking_source']} → ${m['unloading_party']}'),
                    trailing: TextButton(
                      onPressed: () => _resolvePartyMismatch(m['id'].toString()),
                      child: const Text('Resolve'),
                    ),
                  )).toList()),
                  _buildSection('Bales Mismatch', Colors.orange, balesMismatch.map((b) => ListTile(
                    title: Text('Trip #${b['trip_no']} (${b['truck_no']})'),
                    subtitle: Text('Loaded: ${b['loaded_bales']} ≠ Unloaded: ${b['unloaded_bales']}'),
                  )).toList()),
                ],
              ),
            ),
    );
  }

  Widget _buildSection(String title, Color color, List<Widget> children) {
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: ExpansionTile(
        initiallyExpanded: children.isNotEmpty,
        title: Text('$title (${children.length})', style: TextStyle(fontWeight: FontWeight.bold, color: color)),
        children: children.isEmpty
            ? [const Padding(padding: EdgeInsets.all(12), child: Text('No active alerts'))]
            : children,
      ),
    );
  }
}

