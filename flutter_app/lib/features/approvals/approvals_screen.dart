import 'package:flutter/material.dart';
import '../../core/api/api_client.dart';

class ApprovalsScreen extends StatefulWidget {
  const ApprovalsScreen({super.key});

  @override
  State<ApprovalsScreen> createState() => _ApprovalsScreenState();
}

class _ApprovalsScreenState extends State<ApprovalsScreen> {
  final _dio = ApiClient().dio;
  bool _loading = true;
  List<dynamic> _unlockRequests = [];
  List<dynamic> _pending = [];
  List<dynamic> _activeManagers = [];

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  Future<void> _loadAll() async {
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        _dio.get('/auth/access-requests'),
        _dio.get('/approvals/pending'),
        _dio.get('/auth/users'),
      ]);
      final pData = results[1].data as Map<String, dynamic>? ?? {};
      final users = (results[2].data as List?) ?? [];
      final now = DateTime.now();
      final active = users.where((u) {
        if (u['role'] != 'MANAGER' || u['temp_unlocked_until'] == null) return false;
        final dt = DateTime.tryParse(u['temp_unlocked_until'].toString());
        return dt != null && dt.isAfter(now);
      }).toList();
      if (mounted) {
        setState(() {
          _unlockRequests = (results[0].data as List?) ?? [];
          _activeManagers = active;
          _pending = [
            ...((pData['dispatches'] as List?) ?? []),
            ...((pData['trips'] as List?) ?? []),
            ...((pData['sources'] as List?) ?? []),
          ];
        });
      }
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _unlockManager(String id, String defaultEnd) async {
    await _dio.post('/auth/access-requests/$id/unlock', data: {'unlockUntilTime': defaultEnd});
    await _loadAll();
  }

  Future<void> _rejectUnlock(String id) async {
    await _dio.post('/auth/access-requests/$id/reject');
    await _loadAll();
  }

  Future<void> _revokeManager(String userId) async {
    await _dio.post('/auth/users/$userId/lock');
    await _loadAll();
  }

  Future<void> _actEntry(String module, String id, bool approve) async {
    await _dio.post('/approvals/$module/$id/${approve ? 'approve' : 'reject'}');
    await _loadAll();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Admin Approvals')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _loadAll,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  if (_unlockRequests.isNotEmpty) ...[
                    Text('Manager Unlock Requests (${_unlockRequests.length})',
                        style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
                    const SizedBox(height: 8),
                    ..._unlockRequests.map((req) => Card(
                          color: Colors.amber.shade50,
                          child: ListTile(
                            title: Text('@${req['username']} • Unlock Request'),
                            subtitle: Text('${req['reason'] ?? ''}'),
                            trailing: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                IconButton(
                                  icon: const Icon(Icons.check_circle, color: Colors.green),
                                  onPressed: () => _unlockManager(req['id'], (req['access_end'] ?? '19:00').toString()),
                                ),
                                IconButton(
                                  icon: const Icon(Icons.cancel, color: Colors.red),
                                  onPressed: () => _rejectUnlock(req['id']),
                                ),
                              ],
                            ),
                          ),
                        )),
                    const SizedBox(height: 16),
                  ],
                  if (_activeManagers.isNotEmpty) ...[
                    Text('Active Unlocked Managers (${_activeManagers.length})',
                        style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
                    const SizedBox(height: 8),
                    ..._activeManagers.map((u) => Card(
                          color: Colors.green.shade50,
                          child: ListTile(
                            title: Text('${u['full_name'] ?? u['username']} (@${u['username']})'),
                            subtitle: const Text('Dashboard currently unlocked'),
                            trailing: TextButton.icon(
                              icon: const Icon(Icons.lock, color: Colors.red, size: 18),
                              label: const Text('Revoke', style: TextStyle(color: Colors.red)),
                              onPressed: () => _revokeManager(u['id'].toString()),
                            ),
                          ),
                        )),
                    const SizedBox(height: 16),
                  ],
                  Text('Pending Entries (${_pending.length})',
                      style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
                  const SizedBox(height: 8),
                  if (_pending.isEmpty)
                    const Card(child: Padding(padding: EdgeInsets.all(16), child: Text('No pending entries.')))
                  else
                    ..._pending.map((item) => Card(
                          child: ListTile(
                            title: Text('${item['module'].toString().toUpperCase()} • ${item['ref_no'] ?? ''}'),
                            subtitle: Text('${item['title'] ?? ''}'),
                            trailing: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                IconButton(
                                  icon: const Icon(Icons.check_circle, color: Colors.green),
                                  onPressed: () => _actEntry(item['module'], item['id'], true),
                                ),
                                IconButton(
                                  icon: const Icon(Icons.cancel, color: Colors.red),
                                  onPressed: () => _actEntry(item['module'], item['id'], false),
                                ),
                              ],
                            ),
                          ),
                        )),
                ],
              ),
            ),
    );
  }
}

