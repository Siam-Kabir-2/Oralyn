import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_motion.dart';
import '../../../core/theme/app_tokens.dart';
import '../../widgets/common/app_components.dart';
import '../../widgets/common/page_layout.dart';

const _topics = [
  (
    Icons.spa_outlined,
    'Benign lesions',
    'Many oral changes are non-cancerous, including irritation and common ulcers. Persistent or changing areas still deserve attention.',
  ),
  (
    Icons.manage_search_outlined,
    'Potentially malignant disorders',
    'OPMDs are a group of oral conditions that may carry increased risk and should be evaluated by a trained professional.',
  ),
  (
    Icons.warning_amber_rounded,
    'Warning signs',
    'A sore lasting over two weeks, red or white patches, unexplained lumps, bleeding, numbness, or difficulty swallowing should be assessed.',
  ),
  (
    Icons.medical_services_outlined,
    'When to seek evaluation',
    'Arrange an examination when a change persists, worsens, returns frequently, or concerns you—even if a screening result is lower concern.',
  ),
];

const _steps = [
  (
    'Lips and gums',
    'Look for sores, swelling, or color changes.',
    'check_lips_gums',
    'Mouth diagram highlighting areas along the lips and gumline.',
  ),
  (
    'Cheeks and palate',
    'Use clean fingers to gently pull each cheek aside.',
    'check_cheeks_palate',
    'Diagram showing the inside of both cheeks and the roof of the mouth.',
  ),
  (
    'Tongue',
    'Check the top, sides, and underneath in good light.',
    'check_tongue',
    'Diagram showing the upper surface, sides, and underside of the tongue.',
  ),
  (
    'Neck and jaw',
    'Notice any new lump, tenderness, or persistent swelling.',
    'check_neck_jaw',
    'Diagram showing where to look and feel around the jaw and neck.',
  ),
];

const _habits = [
  (
    Icons.smoke_free_outlined,
    'Tobacco and betel nut',
    'Avoid tobacco and betel nut in every form'
  ),
  (Icons.local_bar_outlined, 'Alcohol', 'Limit alcohol use'),
  (
    Icons.brush_outlined,
    'Oral hygiene',
    'Brush gently twice daily and clean between teeth'
  ),
  (
    Icons.restaurant_outlined,
    'Nutrition',
    'Choose varied fruit, vegetables, and protein'
  ),
  (
    Icons.medical_services_outlined,
    'Dental visits',
    'Attend routine dental examinations'
  ),
  (
    Icons.wb_sunny_outlined,
    'Lip protection',
    'Use lip protection when exposed to strong sun'
  ),
];

const _references = [
  (
    'National Institute of Dental and Craniofacial Research',
    'Oral cancer symptoms, risk factors, and when to seek evaluation.',
    'https://www.nidcr.nih.gov/health-info/oral-cancer',
  ),
  (
    'WHO International Agency for Research on Cancer',
    'Oral cancer prevention evidence for tobacco, areca nut, and alcohol.',
    'https://handbooks.iarc.who.int/documents-handbooks/hb19/vol19-evaluations.pdf',
  ),
  (
    'American Dental Association',
    'Daily brushing, interdental cleaning, and routine dental care.',
    'https://www.mouthhealthy.org/all-topics-a-z/brushing-your-teeth',
  ),
  (
    'NHS England',
    'Emergency and urgent assessment criteria for swelling and bleeding.',
    'https://www.england.nhs.uk/long-read/clinical-guidance-unscheduled-urgent-and-non-urgent-dental-care/',
  ),
];

class EducationScreen extends StatelessWidget {
  const EducationScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final type = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: const Text('Oral Health Guide')),
      body: PageList(
        children: [
          _GuidePanel(
            color: AppColors.illustrationWash,
            child: _IllustratedText(
              art: const _GuideArt('guide_hero', size: 152),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _Heading('Know Your Mouth', style: type.displaySmall),
                  const SizedBox(height: AppSpace.small),
                  const Text('Recognize changes. Build healthy habits.'),
                ],
              ),
            ),
          ),
          const SizedBox(height: AppSpace.large),
          const _GuidePanel(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _IllustratedText(
                  art: _GuideArt('oral_changes',
                      size: 136,
                      label:
                          'Illustrated mouth with callouts for a sore, a patch, and a lump.'),
                  child: _SectionCopy(
                    title: 'Changes inside your mouth',
                    body:
                        'Common changes and when professional assessment matters.',
                  ),
                ),
                SizedBox(height: AppSpace.gap),
                Text(
                    'The illustrations show where to look. A dentist or doctor can assess what a change means.'),
              ],
            ),
          ),
          const SizedBox(height: AppSpace.medium),
          const SectionHeader(title: 'What to look for'),
          const SizedBox(height: AppSpace.small),
          for (final (index, (icon, title, body)) in _topics.indexed)
            _GuideDetails(
              icon: icon,
              title: title,
              initiallyExpanded: index == 2,
              emphasize: index == 2,
              child: Text(body),
            ),
          const SizedBox(height: AppSpace.section),
          const SectionHeader(title: 'A 60-second monthly self-check'),
          const SizedBox(height: AppSpace.gap),
          const _SelfCheck(),
          const SizedBox(height: AppSpace.large),
          const _GuidePanel(
            color: AppColors.illustrationWash,
            child: _IllustratedText(
              art: _GuideArt('daily_prevention',
                  size: 132,
                  label:
                      'Illustrated oral care, prevention, and dental visit symbols.'),
              child: _Heading('Everyday prevention'),
            ),
          ),
          const SizedBox(height: AppSpace.gap),
          const _PreventionGrid(),
          const SizedBox(height: AppSpace.large),
          const _GuidePanel(
            color: AppColors.dangerSoft,
            child: _IllustratedText(
              art: _GuideArt('urgent_help', size: 100),
              child: _SectionCopy(
                title: 'When to get urgent help',
                titleColor: AppColors.danger,
                body:
                    'Seek urgent medical help for severe swelling, uncontrolled bleeding, or difficulty breathing or swallowing.',
              ),
            ),
          ),
          const SizedBox(height: AppSpace.gap),
          const _GuidePanel(
            color: AppColors.illustrationWash,
            child: _IllustratedText(
              art: _GuideArt('educational_notice', size: 86),
              child: _SectionCopy(
                title: 'Educational notice',
                body:
                    'This educational content is general information and is not a substitute for advice from a qualified healthcare professional.',
              ),
            ),
          ),
          const SizedBox(height: AppSpace.section),
          const _GuidePanel(
            child: _IllustratedText(
              art: _GuideArt('references', size: 92),
              child: _Heading('References for further reading'),
            ),
          ),
          const SizedBox(height: AppSpace.gap),
          for (final (title, description, url) in _references)
            _GuideDetails(
              icon: Icons.menu_book_outlined,
              title: title,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(description),
                  TextButton.icon(
                    onPressed: () => _openReference(context, url),
                    icon: const Icon(Icons.open_in_new_rounded, size: 17),
                    label: const Text('Open official source'),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }

  Future<void> _openReference(BuildContext context, String url) async {
    if (await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication))
      return;
    if (context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Could not open the reference.')),
      );
    }
  }
}

class _SelfCheck extends StatefulWidget {
  const _SelfCheck();

  @override
  State<_SelfCheck> createState() => _SelfCheckState();
}

class _SelfCheckState extends State<_SelfCheck> {
  final _pageController = PageController();
  int _step = 0;

  void _goTo(int page) {
    if (!AppMotion.enabledOf(context)) {
      _pageController.jumpToPage(page);
      return;
    }
    _pageController.animateToPage(page,
        duration: AppMotion.transition, curve: AppMotion.curve);
  }

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final (title, instructions, _, _) = _steps[_step];
    final type = Theme.of(context).textTheme;
    return _GuidePanel(
      color: AppColors.illustrationWash,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Semantics(
            liveRegion: true,
            child: Text('Step ${_step + 1} of ${_steps.length}',
                style: type.labelLarge?.copyWith(color: AppColors.primaryDark)),
          ),
          SizedBox(
            height: 188,
            child: PageView.builder(
              controller: _pageController,
              onPageChanged: (index) => setState(() => _step = index),
              itemCount: _steps.length,
              itemBuilder: (context, index) {
                final (_, _, asset, label) = _steps[index];
                return Center(child: _GuideArt(asset, size: 176, label: label));
              },
            ),
          ),
          _SectionCopy(title: title, body: instructions),
          const SizedBox(height: AppSpace.small),
          Row(
            children: [
              for (final (index, (label, _, _, _)) in _steps.indexed)
                Expanded(
                  child: Semantics(
                    selected: index == _step,
                    child: IconButton(
                      tooltip: 'Step ${index + 1}: $label',
                      onPressed: () => _goTo(index),
                      icon: CircleAvatar(
                        radius: 14,
                        backgroundColor: index == _step
                            ? AppColors.primaryDark
                            : AppColors.surface,
                        foregroundColor: index == _step
                            ? AppColors.surface
                            : AppColors.primaryDark,
                        child: Text('${index + 1}',
                            style:
                                const TextStyle(fontWeight: FontWeight.bold)),
                      ),
                    ),
                  ),
                ),
            ],
          ),
          const Text(
              'Use the steps to notice changes and discuss concerns with a dental professional.'),
        ],
      ),
    );
  }
}

class _PreventionGrid extends StatelessWidget {
  const _PreventionGrid();

  @override
  Widget build(BuildContext context) => LayoutBuilder(
        builder: (context, constraints) {
          final type = Theme.of(context).textTheme;
          final twoColumns = constraints.maxWidth >= 264 &&
              MediaQuery.textScalerOf(context).scale(16) <= 21;
          final cards = [
            for (final (icon, title, body) in _habits)
              _GuidePanel(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(icon, color: AppColors.primaryDark),
                    const SizedBox(height: AppSpace.small),
                    _Heading(title, style: type.titleMedium),
                    const SizedBox(height: AppSpace.micro),
                    Text(body),
                  ],
                ),
              ),
          ];
          return Column(
            children: [
              for (var index = 0;
                  index < cards.length;
                  index += twoColumns ? 2 : 1) ...[
                if (index > 0) const SizedBox(height: AppSpace.gap),
                if (twoColumns)
                  IntrinsicHeight(
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Expanded(child: cards[index]),
                        const SizedBox(width: AppSpace.gap),
                        Expanded(child: cards[index + 1]),
                      ],
                    ),
                  )
                else
                  SizedBox(width: double.infinity, child: cards[index]),
              ],
            ],
          );
        },
      );
}

class _GuideDetails extends StatelessWidget {
  const _GuideDetails({
    required this.icon,
    required this.title,
    required this.child,
    this.initiallyExpanded = false,
    this.emphasize = false,
  });

  final IconData icon;
  final String title;
  final Widget child;
  final bool initiallyExpanded;
  final bool emphasize;

  @override
  Widget build(BuildContext context) => Card(
        margin: const EdgeInsets.only(bottom: AppSpace.small),
        clipBehavior: Clip.antiAlias,
        child: ExpansionTile(
          key: PageStorageKey(title),
          initiallyExpanded: initiallyExpanded,
          expansionAnimationStyle: AnimationStyle(
            duration: AppMotion.durationOf(context, AppMotion.transition),
            curve: AppMotion.curve,
          ),
          shape: const Border(),
          collapsedShape: const Border(),
          expandedCrossAxisAlignment: CrossAxisAlignment.stretch,
          childrenPadding: const EdgeInsets.fromLTRB(
            AppSpace.medium,
            0,
            AppSpace.medium,
            AppSpace.medium,
          ),
          leading: Icon(icon,
              color: emphasize ? AppColors.warning : AppColors.primaryDark),
          title: Text(title, style: Theme.of(context).textTheme.titleMedium),
          children: [child],
        ),
      );
}

class _GuidePanel extends StatelessWidget {
  const _GuidePanel({required this.child, this.color = AppColors.surface});

  final Widget child;
  final Color color;

  @override
  Widget build(BuildContext context) => DecoratedBox(
        decoration: BoxDecoration(
          color: color,
          borderRadius: BorderRadius.circular(AppRadius.feature),
          border: Border.all(color: AppColors.surfaceOutline),
        ),
        child: Padding(
            padding: const EdgeInsets.all(AppSpace.medium), child: child),
      );
}

class _IllustratedText extends StatelessWidget {
  const _IllustratedText({required this.child, required this.art});

  final Widget child;
  final Widget art;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
        builder: (context, constraints) {
          if (MediaQuery.textScalerOf(context).scale(16) > 22) {
            return Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  child,
                  const SizedBox(height: AppSpace.gap),
                  Center(child: art),
                ]);
          }
          return Row(children: [
            Expanded(child: child),
            const SizedBox(width: AppSpace.small),
            ConstrainedBox(
              constraints: BoxConstraints(maxWidth: constraints.maxWidth * .43),
              child: art,
            ),
          ]);
        },
      );
}

class _SectionCopy extends StatelessWidget {
  const _SectionCopy(
      {required this.title, required this.body, this.titleColor});

  final String title;
  final String body;
  final Color? titleColor;

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _Heading(title,
              style: Theme.of(context)
                  .textTheme
                  .titleLarge
                  ?.copyWith(color: titleColor)),
          const SizedBox(height: AppSpace.small),
          Text(body),
        ],
      );
}

class _Heading extends StatelessWidget {
  const _Heading(this.label, {this.style});

  final String label;
  final TextStyle? style;

  @override
  Widget build(BuildContext context) => Semantics(
        header: true,
        child:
            Text(label, style: style ?? Theme.of(context).textTheme.titleLarge),
      );
}

class _GuideArt extends StatelessWidget {
  const _GuideArt(this.asset, {required this.size, this.label});

  final String asset;
  final double size;
  final String? label;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
        builder: (context, constraints) {
          final side = constraints.constrainWidth(size);
          final pixels = (side * MediaQuery.devicePixelRatioOf(context)).ceil();
          return Image.asset(
            'assets/images/oral_health_guide/$asset.png',
            width: side,
            height: side,
            cacheWidth: pixels.clamp(1, 1254),
            fit: BoxFit.contain,
            excludeFromSemantics: label == null,
            semanticLabel: label,
          );
        },
      );
}
