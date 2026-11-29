import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_tokens.dart';
import 'paper_surface.dart';

class PageList extends StatelessWidget {
  const PageList({
    super.key,
    required this.children,
    this.padding = const EdgeInsets.fromLTRB(
        AppSpace.page, AppSpace.medium, AppSpace.page, AppSpace.large),
    this.controller,
    this.onRefresh,
    this.maxWidth = 620,
  });

  final List<Widget> children;
  final EdgeInsetsGeometry padding;
  final ScrollController? controller;
  final RefreshCallback? onRefresh;
  final double maxWidth;

  @override
  Widget build(BuildContext context) {
    final list = ListView(
      controller: controller,
      padding: padding,
      physics: onRefresh == null ? null : const AlwaysScrollableScrollPhysics(),
      keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
      children: children,
    );
    return PaperSurface(
      child: SafeArea(
        child: Align(
          alignment: Alignment.topCenter,
          child: ConstrainedBox(
            constraints: BoxConstraints(maxWidth: maxWidth),
            child: onRefresh == null
                ? list
                : RefreshIndicator(onRefresh: onRefresh!, child: list),
          ),
        ),
      ),
    );
  }
}

class PageIntro extends StatelessWidget {
  const PageIntro({
    super.key,
    required this.title,
    required this.description,
    required this.icon,
    this.compact = false,
  });

  final String title;
  final String description;
  final IconData icon;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final type = Theme.of(context).textTheme;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        PageGlyph(icon: icon, size: compact ? 36 : 44),
        const SizedBox(width: AppSpace.gap),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Semantics(
                header: true,
                child: Text(title,
                    style: compact ? type.titleMedium : type.headlineMedium),
              ),
              const SizedBox(height: AppSpace.micro),
              Text(description,
                  style: type.bodyMedium?.copyWith(
                    color: AppColors.secondaryText,
                  )),
            ],
          ),
        ),
      ],
    );
  }
}

class PageGlyph extends StatelessWidget {
  const PageGlyph({super.key, required this.icon, this.size = 44});
  final IconData icon;
  final double size;

  @override
  Widget build(BuildContext context) => DecoratedBox(
        decoration: BoxDecoration(
          color: AppColors.accentTint,
          borderRadius: BorderRadius.circular(AppRadius.control),
        ),
        child: SizedBox.square(
          dimension: size,
          child: Icon(icon, size: size / 2, color: AppColors.primaryDark),
        ),
      );
}

class PageStateCard extends StatelessWidget {
  const PageStateCard({
    super.key,
    required this.icon,
    required this.title,
    this.description,
    this.action,
  });

  final IconData icon;
  final String title;
  final String? description;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final type = Theme.of(context).textTheme;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(AppSpace.section),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            PageGlyph(icon: icon, size: 50),
            const SizedBox(height: AppSpace.gap),
            Text(title, textAlign: TextAlign.center, style: type.titleLarge),
            if (description != null) ...[
              const SizedBox(height: AppSpace.micro),
              Text(description!,
                  textAlign: TextAlign.center,
                  style: type.bodyMedium
                      ?.copyWith(color: AppColors.secondaryText)),
            ],
            if (action != null) ...[
              const SizedBox(height: AppSpace.small),
              action!,
            ],
          ],
        ),
      ),
    );
  }
}
