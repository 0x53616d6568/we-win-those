FROM clamav/clamav:stable
# Allow the complete 150 MiB video upload, with room for container parsing.
RUN printf '\nStreamMaxLength 200M\nMaxFileSize 200M\nMaxScanSize 400M\nAlertExceedsMax yes\n' >> /etc/clamav/clamd.conf
