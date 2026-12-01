# Packages the unpacked electron-builder Linux output.
# Required defines: app_version, unpacked_dir, pkg_dir, license_file

%global debug_package %{nil}
%global __os_install_post %{nil}
%global __strip /bin/true
%global source_date_epoch_from_changelog 0
# Electron bundles its own libraries; do not advertise or auto-require them
%global __provides_exclude_from ^%{_prefix}/lib/abviewer/.*$
%global __requires_exclude_from ^%{_prefix}/lib/abviewer/.*$

Name:           abviewer
Version:        %{app_version}
Release:        1
Summary:        Live Azure DevOps work item tree viewer
License:        MIT
URL:            https://github.com/larsfagerbakke/ABViewer
ExclusiveArch:  x86_64
AutoReqProv:    no
Requires:       gtk3
Requires:       nss
Requires:       libXScrnSaver
Requires:       xdg-utils
Requires:       at-spi2-core

%description
ABViewer shows an Azure DevOps work item as a tree of its child items and keeps
it up to date. It authenticates through the Azure CLI (az) and needs no
separate sign-in.

%install
install -d %{buildroot}%{_prefix}/lib/abviewer
cp -a %{unpacked_dir}/. %{buildroot}%{_prefix}/lib/abviewer/
install -d %{buildroot}%{_bindir}
ln -s ../lib/abviewer/abviewer %{buildroot}%{_bindir}/abviewer
install -Dm644 %{pkg_dir}/ABViewer.desktop %{buildroot}%{_datadir}/applications/ABViewer.desktop
install -Dm644 %{pkg_dir}/abviewer.png %{buildroot}%{_datadir}/icons/hicolor/256x256/apps/abviewer.png
install -Dm644 %{license_file} %{buildroot}%{_licensedir}/abviewer/LICENSE

%files
%{_prefix}/lib/abviewer
%attr(4755,root,root) %{_prefix}/lib/abviewer/chrome-sandbox
%{_bindir}/abviewer
%{_datadir}/applications/ABViewer.desktop
%{_datadir}/icons/hicolor/256x256/apps/abviewer.png
%license %{_licensedir}/abviewer/LICENSE
