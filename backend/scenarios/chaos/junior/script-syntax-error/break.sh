#!/bin/bash
set -e
echo "💥 Применяется поломка для сценария: script-syntax-error"
printf '#!/bin/bash\necho "unclosed\n' | sudo tee /home/sandbox/script.sh >/dev/null
sudo chmod +x /home/sandbox/script.sh


echo "✅ Поломка активирована. Теперь система в неисправном состоянии."