import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const NgaliApp());
}

const Color accent = Color(0xFF8B5CF6);
const Color accentBlue = Color(0xFF3B82F6);
const Color backgroundDark = Color(0xFF090D1A);
const Color panelDark = Color(0xFF12182B);
const Color panelLight = Color(0xFF1A2239);

class NgaliApp extends StatefulWidget {
  const NgaliApp({super.key});

  @override
  State<NgaliApp> createState() => _NgaliAppState();
}

class _NgaliAppState extends State<NgaliApp> {
  bool darkMode = true;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      title: 'NGALI APP CONTROL',
      theme: ThemeData(
        useMaterial3: true,
        brightness: darkMode ? Brightness.dark : Brightness.light,
        colorScheme: ColorScheme.fromSeed(
          seedColor: accent,
          brightness: darkMode ? Brightness.dark : Brightness.light,
        ),
        scaffoldBackgroundColor:
            darkMode ? backgroundDark : const Color(0xFFF4F5FA),
        fontFamily: 'Arial',
      ),
      home: NgaliHomePage(
        darkMode: darkMode,
        onThemeChanged: (value) => setState(() => darkMode = value),
      ),
    );
  }
}

// =====================================================
// MODELES
// =====================================================

class NgaliTask {
  String title;
  bool completed;

  NgaliTask({
    required this.title,
    this.completed = false,
  });

  Map<String, dynamic> toJson() => {
        'title': title,
        'completed': completed,
      };

  factory NgaliTask.fromJson(Map<String, dynamic> json) {
    return NgaliTask(
      title: json['title'] ?? '',
      completed: json['completed'] ?? false,
    );
  }
}

class NgaliProject {
  String name;
  String description;
  String domain;
  DateTime createdAt;
  List<NgaliTask> tasks;

  NgaliProject({
    required this.name,
    required this.description,
    required this.domain,
    required this.createdAt,
    List<NgaliTask>? tasks,
  }) : tasks = tasks ?? [];

  Map<String, dynamic> toJson() => {
        'name': name,
        'description': description,
        'domain': domain,
        'createdAt': createdAt.toIso8601String(),
        'tasks': tasks.map((task) => task.toJson()).toList(),
      };

  factory NgaliProject.fromJson(Map<String, dynamic> json) {
    return NgaliProject(
      name: json['name'] ?? '',
      description: json['description'] ?? '',
      domain: json['domain'] ?? 'Personnel',
      createdAt: DateTime.tryParse(json['createdAt'] ?? '') ??
          DateTime.now(),
      tasks: (json['tasks'] as List? ?? [])
          .map((item) => NgaliTask.fromJson(
                Map<String, dynamic>.from(item),
              ))
          .toList(),
    );
  }
}

// =====================================================
// PAGE PRINCIPALE
// =====================================================

class NgaliHomePage extends StatefulWidget {
  final bool darkMode;
  final ValueChanged<bool> onThemeChanged;

  const NgaliHomePage({
    super.key,
    required this.darkMode,
    required this.onThemeChanged,
  });

  @override
  State<NgaliHomePage> createState() => _NgaliHomePageState();
}

class _NgaliHomePageState extends State<NgaliHomePage> {
  int selectedPage = 0;
  bool loading = true;
  List<NgaliProject> projects = [];

  final searchController = TextEditingController();

  final menuItems = [
    'Tableau de bord',
    'Mes projets',
    'NGALI AI',
    'Activités',
    'Paramètres',
  ];

  final menuIcons = [
    Icons.grid_view_rounded,
    Icons.folder_copy_rounded,
    Icons.auto_awesome_rounded,
    Icons.timeline_rounded,
    Icons.settings_rounded,
  ];

  Color get panelColor =>
      widget.darkMode ? panelDark : Colors.white;

  Color get secondaryColor =>
      widget.darkMode ? panelLight : const Color(0xFFF0EDFF);

  Color get mainTextColor =>
      widget.darkMode ? Colors.white : const Color(0xFF182033);

  Color get mutedTextColor =>
      widget.darkMode ? const Color(0xFF929CB8) : Colors.black54;

  @override
  void initState() {
    super.initState();
    loadProjects();
  }

  @override
  void dispose() {
    searchController.dispose();
    super.dispose();
  }

  Future<void> loadProjects() async {
    final prefs = await SharedPreferences.getInstance();
    final saved = prefs.getString('ngali_projects_v2');

    if (saved != null) {
      try {
        final List decoded = jsonDecode(saved);
        projects = decoded
            .map((item) => NgaliProject.fromJson(
                  Map<String, dynamic>.from(item),
                ))
            .toList();
      } catch (_) {
        projects = [];
      }
    }

    if (mounted) setState(() => loading = false);
  }

  Future<void> saveProjects() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      'ngali_projects_v2',
      jsonEncode(projects.map((p) => p.toJson()).toList()),
    );

    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final compact = constraints.maxWidth < 850;

        return Scaffold(
          drawer: compact ? Drawer(child: buildSidebar()) : null,
          body: Row(
            children: [
              if (!compact) buildSidebar(),
              Expanded(
                child: Column(
                  children: [
                    buildTopBar(compact),
                    Expanded(
                      child: loading
                          ? const Center(
                              child: CircularProgressIndicator(),
                            )
                          : buildCurrentPage(),
                    ),
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  // ===================================================
  // MENU LATERAL
  // ===================================================

  Widget buildSidebar() {
    return Container(
      width: 250,
      decoration: BoxDecoration(
        color: panelColor,
        border: Border(
          right: BorderSide(
            color: widget.darkMode
                ? Colors.white10
                : Colors.black12,
          ),
        ),
      ),
      child: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(22, 26, 15, 35),
              child: Row(
                children: [
                  Container(
                    width: 45,
                    height: 45,
                    decoration: BoxDecoration(
                      gradient: const LinearGradient(
                        colors: [accent, accentBlue],
                      ),
                      borderRadius: BorderRadius.circular(15),
                      boxShadow: [
                        BoxShadow(
                          color: accent.withValues(alpha: 0.35),
                          blurRadius: 18,
                          offset: const Offset(0, 6),
                        ),
                      ],
                    ),
                    child: const Icon(
                      Icons.hexagon_rounded,
                      color: Colors.white,
                      size: 27,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'NGALI',
                        style: TextStyle(
                          color: mainTextColor,
                          fontSize: 20,
                          fontWeight: FontWeight.w900,
                          letterSpacing: 2,
                        ),
                      ),
                      Text(
                        'APP CONTROL',
                        style: TextStyle(
                          color: mutedTextColor,
                          fontSize: 9,
                          letterSpacing: 2,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 22),
              child: Text(
                'ESPACE DE TRAVAIL',
                style: TextStyle(
                  color: mutedTextColor,
                  fontSize: 10,
                  fontWeight: FontWeight.bold,
                  letterSpacing: 1.5,
                ),
              ),
            ),
            const SizedBox(height: 14),
            ...List.generate(menuItems.length, (index) {
              final selected = selectedPage == index;

              return Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 12,
                  vertical: 4,
                ),
                child: InkWell(
                  borderRadius: BorderRadius.circular(13),
                  onTap: () {
                    setState(() => selectedPage = index);
                    Navigator.of(context).maybePop();
                  },
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 180),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 14,
                      vertical: 15,
                    ),
                    decoration: BoxDecoration(
                      gradient: selected
                          ? const LinearGradient(
                              colors: [accent, Color(0xFF5942C8)],
                            )
                          : null,
                      borderRadius: BorderRadius.circular(13),
                      boxShadow: selected
                          ? [
                              BoxShadow(
                                color: accent.withValues(alpha: 0.2),
                                blurRadius: 15,
                                offset: const Offset(0, 5),
                              ),
                            ]
                          : [],
                    ),
                    child: Row(
                      children: [
                        Icon(
                          menuIcons[index],
                          size: 20,
                          color: selected ? Colors.white : mutedTextColor,
                        ),
                        const SizedBox(width: 13),
                        Expanded(
                          child: Text(
                            menuItems[index],
                            style: TextStyle(
                              color:
                                  selected ? Colors.white : mutedTextColor,
                              fontWeight: selected
                                  ? FontWeight.bold
                                  : FontWeight.w500,
                              fontSize: 13,
                            ),
                          ),
                        ),
                        if (selected)
                          const Icon(
                            Icons.circle,
                            size: 6,
                            color: Colors.white,
                          ),
                      ],
                    ),
                  ),
                ),
              );
            }),
            const Spacer(),
            Container(
              margin: const EdgeInsets.all(14),
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    accent.withValues(alpha: 0.2),
                    accentBlue.withValues(alpha: 0.08),
                  ],
                ),
                border: Border.all(
                  color: accent.withValues(alpha: 0.2),
                ),
                borderRadius: BorderRadius.circular(17),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(
                    Icons.auto_awesome_rounded,
                    color: accent,
                    size: 25,
                  ),
                  const SizedBox(height: 12),
                  Text(
                    'NGALI AI',
                    style: TextStyle(
                      color: mainTextColor,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Votre espace intelligent de travail.',
                    style: TextStyle(
                      color: mutedTextColor,
                      fontSize: 11,
                    ),
                  ),
                  const SizedBox(height: 12),
                  TextButton(
                    onPressed: () => setState(() => selectedPage = 2),
                    child: const Text('Découvrir →'),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(17),
              child: Row(
                children: [
                  const CircleAvatar(
                    backgroundColor: accent,
                    child: Icon(Icons.person, color: Colors.white),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Administrateur',
                          style: TextStyle(
                            color: mainTextColor,
                            fontWeight: FontWeight.bold,
                            fontSize: 12,
                          ),
                        ),
                        Text(
                          'Compte principal',
                          style: TextStyle(
                            color: mutedTextColor,
                            fontSize: 10,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ===================================================
  // BARRE SUPERIEURE
  // ===================================================

  Widget buildTopBar(bool compact) {
    return Container(
      height: 75,
      padding: const EdgeInsets.symmetric(horizontal: 24),
      decoration: BoxDecoration(
        color: panelColor,
        border: Border(
          bottom: BorderSide(
            color: widget.darkMode
                ? Colors.white10
                : Colors.black12,
          ),
        ),
      ),
      child: Row(
        children: [
          if (compact)
            Builder(
              builder: (context) => IconButton(
                icon: const Icon(Icons.menu_rounded),
                onPressed: () => Scaffold.of(context).openDrawer(),
              ),
            ),
          Expanded(
            child: Text(
              menuItems[selectedPage],
              style: TextStyle(
                color: mainTextColor,
                fontSize: 18,
                fontWeight: FontWeight.bold,
              ),
            ),
          ),
          IconButton(
            tooltip: 'Changer de thème',
            onPressed: () => widget.onThemeChanged(!widget.darkMode),
            icon: Icon(
              widget.darkMode
                  ? Icons.light_mode_rounded
                  : Icons.dark_mode_rounded,
              color: mutedTextColor,
            ),
          ),
          const SizedBox(width: 8),
          Stack(
            children: [
              IconButton(
                onPressed: () {},
                icon: Icon(
                  Icons.notifications_none_rounded,
                  color: mutedTextColor,
                ),
              ),
              Positioned(
                right: 10,
                top: 9,
                child: Container(
                  width: 7,
                  height: 7,
                  decoration: const BoxDecoration(
                    color: Colors.redAccent,
                    shape: BoxShape.circle,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(width: 10),
          const CircleAvatar(
            radius: 18,
            backgroundColor: accent,
            child: Icon(Icons.person, color: Colors.white, size: 19),
          ),
        ],
      ),
    );
  }

  Widget buildCurrentPage() {
    switch (selectedPage) {
      case 0:
        return buildDashboard();
      case 1:
        return buildProjectsPage();
      case 2:
        return buildAiPage();
      case 3:
        return buildActivitiesPage();
      case 4:
        return buildSettingsPage();
      default:
        return buildDashboard();
    }
  }

  Widget pagePadding(Widget child) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(25),
      child: child,
    );
  }

  // ===================================================
  // TABLEAU DE BORD
  // ===================================================

  Widget buildDashboard() {
    final taskCount =
        projects.fold<int>(0, (sum, p) => sum + p.tasks.length);

    final completedCount = projects.fold<int>(
      0,
      (sum, p) => sum + p.tasks.where((t) => t.completed).length,
    );

    return pagePadding(
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Bienvenue sur NGALI CONTROL',
            style: TextStyle(
              color: mainTextColor,
              fontSize: 27,
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Votre univers numérique, organisé au même endroit.',
            style: TextStyle(color: mutedTextColor),
          ),
          const SizedBox(height: 25),
          buildWelcomeBanner(),
          const SizedBox(height: 25),
          LayoutBuilder(
            builder: (context, constraints) {
              final columns = constraints.maxWidth > 950
                  ? 4
                  : constraints.maxWidth > 550
                      ? 2
                      : 1;

              return GridView.count(
                crossAxisCount: columns,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                crossAxisSpacing: 15,
                mainAxisSpacing: 15,
                childAspectRatio: columns == 1 ? 3.1 : 1.65,
                children: [
                  statisticCard(
                    'PROJETS',
                    '${projects.length}',
                    Icons.folder_rounded,
                    accent,
                  ),
                  statisticCard(
                    'TÂCHES',
                    '$taskCount',
                    Icons.task_alt_rounded,
                    accentBlue,
                  ),
                  statisticCard(
                    'TERMINÉES',
                    '$completedCount',
                    Icons.check_circle_rounded,
                    Colors.green,
                  ),
                  statisticCard(
                    'EN COURS',
                    '${taskCount - completedCount}',
                    Icons.timelapse_rounded,
                    Colors.orange,
                  ),
                ],
              );
            },
          ),
          const SizedBox(height: 30),
          sectionTitle('Projets récents', 'Voir les projets', () {
            setState(() => selectedPage = 1);
          }),
          const SizedBox(height: 15),
          if (projects.isEmpty)
            emptyState(
              Icons.folder_open_rounded,
              'Aucun projet pour le moment',
              'Créez votre premier projet pour commencer.',
            )
          else
            ...projects.take(4).map(projectCard),
        ],
      ),
    );
  }

  Widget buildWelcomeBanner() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(28),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF6545D8), Color(0xFF344FC5)],
        ),
        borderRadius: BorderRadius.circular(22),
        boxShadow: [
          BoxShadow(
            color: accent.withValues(alpha: 0.2),
            blurRadius: 25,
            offset: const Offset(0, 10),
          ),
        ],
      ),
      child: Wrap(
        alignment: WrapAlignment.spaceBetween,
        crossAxisAlignment: WrapCrossAlignment.center,
        spacing: 20,
        runSpacing: 20,
        children: [
          const SizedBox(
            width: 340,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'UN SEUL ESPACE.\nTOUT VOTRE UNIVERS.',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 24,
                    fontWeight: FontWeight.w900,
                    height: 1.3,
                  ),
                ),
                SizedBox(height: 10),
                Text(
                  'Organisez, pilotez et développez vos projets.',
                  style: TextStyle(
                    color: Colors.white70,
                    fontSize: 13,
                  ),
                ),
              ],
            ),
          ),
          ElevatedButton.icon(
            style: ElevatedButton.styleFrom(
              backgroundColor: Colors.white,
              foregroundColor: const Color(0xFF6545D8),
              padding: const EdgeInsets.symmetric(
                horizontal: 20,
                vertical: 16,
              ),
            ),
            onPressed: showAddProjectDialog,
            icon: const Icon(Icons.add),
            label: const Text('Nouveau projet'),
          ),
        ],
      ),
    );
  }

  Widget statisticCard(
    String title,
    String value,
    IconData icon,
    Color color,
  ) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: panelColor,
        borderRadius: BorderRadius.circular(17),
        border: Border.all(
          color: widget.darkMode ? Colors.white10 : Colors.black12,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                title,
                style: TextStyle(
                  color: mutedTextColor,
                  fontSize: 11,
                  fontWeight: FontWeight.bold,
                  letterSpacing: 1,
                ),
              ),
              Container(
                padding: const EdgeInsets.all(9),
                decoration: BoxDecoration(
                  color: color.withValues(alpha: 0.13),
                  borderRadius: BorderRadius.circular(11),
                ),
                child: Icon(icon, color: color, size: 20),
              ),
            ],
          ),
          Text(
            value,
            style: TextStyle(
              color: mainTextColor,
              fontSize: 29,
              fontWeight: FontWeight.w900,
            ),
          ),
        ],
      ),
    );
  }

  // ===================================================
  // PROJETS
  // ===================================================

  Widget buildProjectsPage() {
    return pagePadding(
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  'Tous mes projets',
                  style: TextStyle(
                    color: mainTextColor,
                    fontSize: 25,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
              ElevatedButton.icon(
                onPressed: showAddProjectDialog,
                icon: const Icon(Icons.add),
                label: const Text('Créer'),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            '${projects.length} projet(s) enregistré(s)',
            style: TextStyle(color: mutedTextColor),
          ),
          const SizedBox(height: 22),
          if (projects.isEmpty)
            emptyState(
              Icons.create_new_folder_rounded,
              'Votre espace est vide',
              'Ajoutez un projet pour commencer.',
            )
          else
            ...projects.map(projectCard),
        ],
      ),
    );
  }

  Widget projectCard(NgaliProject project) {
    final completed =
        project.tasks.where((task) => task.completed).length;

    final progress =
        project.tasks.isEmpty ? 0.0 : completed / project.tasks.length;

    return Container(
      margin: const EdgeInsets.only(bottom: 14),
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: panelColor,
        borderRadius: BorderRadius.circular(17),
        border: Border.all(
          color: widget.darkMode ? Colors.white10 : Colors.black12,
        ),
      ),
      child: Row(
        children: [
          Container(
            width: 48,
            height: 48,
            decoration: BoxDecoration(
              color: accent.withValues(alpha: 0.15),
              borderRadius: BorderRadius.circular(13),
            ),
            child: const Icon(
              Icons.folder_rounded,
              color: accent,
              size: 25,
            ),
          ),
          const SizedBox(width: 15),
          Expanded(
            child: InkWell(
              onTap: () => openProject(project),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    project.name,
                    style: TextStyle(
                      color: mainTextColor,
                      fontWeight: FontWeight.bold,
                      fontSize: 15,
                    ),
                  ),
                  const SizedBox(height: 5),
                  Text(
                    project.description.isEmpty
                        ? project.domain
                        : project.description,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: mutedTextColor,
                      fontSize: 12,
                    ),
                  ),
                  const SizedBox(height: 10),
                  LinearProgressIndicator(
                    value: progress,
                    minHeight: 5,
                    borderRadius: BorderRadius.circular(10),
                    backgroundColor: secondaryColor,
                    color: accent,
                  ),
                  const SizedBox(height: 5),
                  Text(
                    '${project.tasks.length} tâches • ${(progress * 100).round()} %',
                    style: TextStyle(
                      color: mutedTextColor,
                      fontSize: 10,
                    ),
                  ),
                ],
              ),
            ),
          ),
          IconButton(
            tooltip: 'Ouvrir',
            onPressed: () => openProject(project),
            icon: Icon(
              Icons.arrow_forward_ios_rounded,
              size: 17,
              color: mutedTextColor,
            ),
          ),
          IconButton(
            tooltip: 'Supprimer',
            onPressed: () => deleteProject(project),
            icon: const Icon(
              Icons.delete_outline,
              color: Colors.redAccent,
            ),
          ),
        ],
      ),
    );
  }

  Future<void> showAddProjectDialog() async {
    final nameController = TextEditingController();
    final descriptionController = TextEditingController();
    String domain = 'Personnel';

    await showDialog(
      context: context,
      builder: (dialogContext) {
        return StatefulBuilder(
          builder: (context, setDialogState) {
            return AlertDialog(
              backgroundColor: panelColor,
              title: Text(
                'Créer un projet',
                style: TextStyle(color: mainTextColor),
              ),
              content: SizedBox(
                width: 400,
                child: SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      TextField(
                        controller: nameController,
                        decoration: const InputDecoration(
                          labelText: 'Nom du projet',
                          prefixIcon: Icon(Icons.folder),
                        ),
                      ),
                      const SizedBox(height: 15),
                      TextField(
                        controller: descriptionController,
                        maxLines: 3,
                        decoration: const InputDecoration(
                          labelText: 'Description',
                          prefixIcon: Icon(Icons.description),
                        ),
                      ),
                      const SizedBox(height: 15),
                      DropdownButtonFormField<String>(
                        initialValue: domain,
                        decoration: const InputDecoration(
                          labelText: 'Domaine',
                        ),
                        items: [
                          'Personnel',
                          'Travail',
                          'Entreprise',
                          'Études',
                          'Équipe',
                          'Finance',
                          'Autre',
                        ].map((item) {
                          return DropdownMenuItem(
                            value: item,
                            child: Text(item),
                          );
                        }).toList(),
                        onChanged: (value) {
                          if (value != null) {
                            setDialogState(() => domain = value);
                          }
                        },
                      ),
                    ],
                  ),
                ),
              ),
              actions: [
                TextButton(
                  onPressed: () => Navigator.pop(dialogContext),
                  child: const Text('Annuler'),
                ),
                ElevatedButton(
                  onPressed: () async {
                    if (nameController.text.trim().isEmpty) return;

                    projects.insert(
                      0,
                      NgaliProject(
                        name: nameController.text.trim(),
                        description: descriptionController.text.trim(),
                        domain: domain,
                        createdAt: DateTime.now(),
                      ),
                    );

                    await saveProjects();

                    if (dialogContext.mounted) {
                      Navigator.pop(dialogContext);
                    }
                  },
                  child: const Text('Créer le projet'),
                ),
              ],
            );
          },
        );
      },
    );

    nameController.dispose();
    descriptionController.dispose();
  }

  Future<void> deleteProject(NgaliProject project) async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Supprimer ce projet ?'),
        content: Text('Voulez-vous supprimer "${project.name}" ?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: const Text('Annuler'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(dialogContext, true),
            style: ElevatedButton.styleFrom(
              backgroundColor: Colors.redAccent,
            ),
            child: const Text('Supprimer'),
          ),
        ],
      ),
    );

    if (confirm == true) {
      projects.remove(project);
      await saveProjects();
    }
  }

  Future<void> openProject(NgaliProject project) async {
    final controller = TextEditingController();

    await showDialog(
      context: context,
      builder: (dialogContext) {
        return StatefulBuilder(
          builder: (context, setDialogState) {
            return AlertDialog(
              backgroundColor: panelColor,
              title: Text(
                project.name,
                style: TextStyle(color: mainTextColor),
              ),
              content: SizedBox(
                width: 480,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (project.tasks.isEmpty)
                      Padding(
                        padding: const EdgeInsets.all(15),
                        child: Text(
                          'Aucune tâche pour ce projet.',
                          style: TextStyle(color: mutedTextColor),
                        ),
                      ),
                    Flexible(
                      child: ListView(
                        shrinkWrap: true,
                        children: project.tasks.map((task) {
                          return CheckboxListTile(
                            value: task.completed,
                            title: Text(task.title),
                            onChanged: (value) async {
                              task.completed = value ?? false;
                              await saveProjects();
                              setDialogState(() {});
                            },
                          );
                        }).toList(),
                      ),
                    ),
                    const SizedBox(height: 15),
                    TextField(
                      controller: controller,
                      decoration: InputDecoration(
                        hintText: 'Ajouter une tâche',
                        suffixIcon: IconButton(
                          icon: const Icon(Icons.add_circle),
                          onPressed: () async {
                            if (controller.text.trim().isEmpty) return;

                            project.tasks.add(
                              NgaliTask(title: controller.text.trim()),
                            );

                            controller.clear();
                            await saveProjects();
                            setDialogState(() {});
                          },
                        ),
                      ),
                      onSubmitted: (value) async {
                        if (value.trim().isEmpty) return;

                        project.tasks.add(NgaliTask(title: value.trim()));
                        controller.clear();
                        await saveProjects();
                        setDialogState(() {});
                      },
                    ),
                  ],
                ),
              ),
              actions: [
                TextButton(
                  onPressed: () => Navigator.pop(dialogContext),
                  child: const Text('Fermer'),
                ),
              ],
            );
          },
        );
      },
    );

    controller.dispose();
  }

  // ===================================================
  // NGALI AI
  // ===================================================

  Widget buildAiPage() {
    return pagePadding(
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'NGALI AI',
            style: TextStyle(
              color: mainTextColor,
              fontSize: 28,
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Votre assistant intelligent.',
            style: TextStyle(color: mutedTextColor),
          ),
          const SizedBox(height: 25),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(30),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [Color(0xFF6545D8), Color(0xFF263D9B)],
              ),
              borderRadius: BorderRadius.circular(22),
            ),
            child: const Column(
              children: [
                Icon(
                  Icons.auto_awesome,
                  size: 55,
                  color: Colors.white,
                ),
                SizedBox(height: 15),
                Text(
                  'Bienvenue dans NGALI AI',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 23,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                SizedBox(height: 10),
                Text(
                  'Un espace conçu pour accueillir les futurs outils '
                  'intelligents de NGALI APP CONTROL.',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: Colors.white70),
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),
          emptyState(
            Icons.psychology_alt_rounded,
            'Assistant en préparation',
            'La connexion à un service d’intelligence artificielle '
                'sera ajoutée dans une prochaine étape.',
          ),
        ],
      ),
    );
  }

  // ===================================================
  // ACTIVITES
  // ===================================================

  Widget buildActivitiesPage() {
    return pagePadding(
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Activités',
            style: TextStyle(
              color: mainTextColor,
              fontSize: 26,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 20),
          if (projects.isEmpty)
            emptyState(
              Icons.timeline,
              'Aucune activité',
              'Vos projets apparaîtront ici.',
            )
          else
            ...projects.map((project) {
              return Container(
                margin: const EdgeInsets.only(bottom: 12),
                padding: const EdgeInsets.all(17),
                decoration: BoxDecoration(
                  color: panelColor,
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.folder_open, color: accent),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            project.name,
                            style: TextStyle(
                              color: mainTextColor,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          Text(
                            'Projet créé le ${project.createdAt.day}/${project.createdAt.month}/${project.createdAt.year}',
                            style: TextStyle(
                              color: mutedTextColor,
                              fontSize: 11,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              );
            }),
        ],
      ),
    );
  }

  // ===================================================
  // PARAMETRES
  // ===================================================

  Widget buildSettingsPage() {
    return pagePadding(
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Paramètres',
            style: TextStyle(
              color: mainTextColor,
              fontSize: 27,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Personnalisez votre espace NGALI.',
            style: TextStyle(color: mutedTextColor),
          ),
          const SizedBox(height: 25),
          settingsCard(
            Icons.palette_outlined,
            'Apparence',
            'Choisir le thème de l’application',
            Switch(
              value: widget.darkMode,
              activeThumbColor: accent,
              onChanged: widget.onThemeChanged,
            ),
          ),
          settingsCard(
            Icons.folder_outlined,
            'Gestion des projets',
            '${projects.length} projet(s) enregistré(s)',
            const Icon(Icons.chevron_right),
          ),
          settingsCard(
            Icons.storage_outlined,
            'Stockage local',
            'Les projets sont sauvegardés sur cet appareil',
            const Icon(Icons.check_circle, color: Colors.green),
          ),
          settingsCard(
            Icons.info_outline,
            'À propos',
            'NGALI APP CONTROL',
            const Icon(Icons.chevron_right),
          ),
        ],
      ),
    );
  }

  Widget settingsCard(
    IconData icon,
    String title,
    String subtitle,
    Widget trailing,
  ) {
    return Container(
      margin: const EdgeInsets.only(bottom: 13),
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: panelColor,
        borderRadius: BorderRadius.circular(15),
      ),
      child: Row(
        children: [
          Icon(icon, color: accent, size: 24),
          const SizedBox(width: 15),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: TextStyle(
                    color: mainTextColor,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  subtitle,
                  style: TextStyle(
                    color: mutedTextColor,
                    fontSize: 11,
                  ),
                ),
              ],
            ),
          ),
          trailing,
        ],
      ),
    );
  }

  // ===================================================
  // ELEMENTS COMMUNS
  // ===================================================

  Widget sectionTitle(
    String title,
    String action,
    VoidCallback onPressed,
  ) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(
          title,
          style: TextStyle(
            color: mainTextColor,
            fontSize: 19,
            fontWeight: FontWeight.bold,
          ),
        ),
        TextButton(
          onPressed: onPressed,
          child: Text(action),
        ),
      ],
    );
  }

  Widget emptyState(
    IconData icon,
    String title,
    String subtitle,
  ) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(35),
      decoration: BoxDecoration(
        color: panelColor,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        children: [
          Icon(icon, size: 45, color: accent),
          const SizedBox(height: 15),
          Text(
            title,
            textAlign: TextAlign.center,
            style: TextStyle(
              color: mainTextColor,
              fontWeight: FontWeight.bold,
              fontSize: 16,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            subtitle,
            textAlign: TextAlign.center,
            style: TextStyle(
              color: mutedTextColor,
              fontSize: 12,
            ),
          ),
        ],
      ),
    );
  }
}