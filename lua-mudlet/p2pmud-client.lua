-- P2P MUD Client for MUDlet
-- Децентрализованный клиент с процедурной генерацией мира
-- Версия: 1.0 Lua/MUDlet

-- ============================================
-- КОНФИГУРАЦИЯ
-- ============================================
local P2PMUD = P2PMUD or {}
P2PMUD.config = {
    worldSeed = "mud-world-seed",
    biomes = {"forest", "mountain", "desert", "swamp", "plains", "tundra"},
    monsterTypes = {
        { name = "Goblin", health = 30, damage = 5, xp = 10 },
        { name = "Orc", health = 50, damage = 8, xp = 20 },
        { name = "Troll", health = 80, damage = 12, xp = 35 },
        { name = "Dragon", health = 200, damage = 25, xp = 100 },
        { name = "Skeleton", health = 25, damage = 6, xp = 15 },
        { name = "Witch", health = 40, damage = 15, xp = 30 }
    },
    itemTypes = {
        { name = "Sword", type = "weapon", value = 10, damage = 5 },
        { name = "Shield", type = "armor", value = 8, defense = 3 },
        { name = "Potion", type = "consumable", value = 5, heal = 20 },
        { name = "Gold Coin", type = "currency", value = 1 },
        { name = "Magic Staff", type = "weapon", value = 15, damage = 8 },
        { name = "Helmet", type = "armor", value = 6, defense = 2 }
    }
}

-- ============================================
-- КРИПТОГРАФИЯ (упрощенная для Lua)
-- ============================================
P2PMUD.CryptoManager = {}
P2PMUD.CryptoManager.__index = P2PMUD.CryptoManager

function P2PMUD.CryptoManager:new()
    local self = setmetatable({}, P2PMUD.CryptoManager)
    self.keyPair = nil
    self:generateKeyPair()
    return self
end

-- Генерация пары ключей (упрощенная - использует случайные байты)
function P2PMUD.CryptoManager:generateKeyPair()
    -- В реальной реализации использовать Ed25519 через внешнюю библиотеку
    -- Для демонстрации используем псевдослучайный ID
    math.randomseed(os.time() * 1000 + math.random(0, 9999))
    
    local publicKey = ""
    for i = 1, 32 do
        publicKey = publicKey .. string.char(math.random(0, 255))
    end
    
    self.keyPair = {
        publicKey = publicKey,
        secretKey = publicKey -- Упрощение для демо
    }
    
    return {
        publicKey = self:toHex(publicKey),
        secretKey = self:toHex(self.keyPair.secretKey)
    }
end

-- Конвертация в hex строку
function P2PMUD.CryptoManager:toHex(str)
    local hex = ""
    for i = 1, #str do
        hex = hex .. string.format("%02x", str:byte(i))
    end
    return hex
end

-- Получение публичного ключа как идентификатора
function P2PMUD.CryptoManager:getPublicKey()
    if not self.keyPair then
        error("Key pair not initialized")
    end
    return self:toHex(self.keyPair.publicKey)
end

-- Подпись сообщения (упрощенная)
function P2PMUD.CryptoManager:sign(message)
    if not self.keyPair then
        error("Key pair not initialized")
    end
    
    local messageStr = type(message) == "string" and message or json.encode(message)
    
    return {
        data = message,
        signature = self:toHex(string.sub(self.keyPair.secretKey, 1, 16)),
        publicKey = self:getPublicKey()
    }
end

-- Проверка подписи (упрощенная)
function P2PMUD.CryptoManager:verify(signedMessage)
    -- В реальной реализации проверять криптографическую подпись
    return true -- Упрощение для демо
end

-- Деривация сида из публичного ключа
function P2PMUD.CryptoManager:deriveSeed()
    if not self.keyPair then
        error("Key pair not initialized")
    end
    
    local seed = ""
    for i = 1, math.min(16, #self.keyPair.publicKey) do
        seed = seed .. string.format("%02x", self.keyPair.publicKey:byte(i))
    end
    return seed
end

-- ============================================
-- ПРОЦЕДУРНАЯ ГЕНЕРАЦИЯ МИРА
-- ============================================
P2PMUD.WorldGenerator = {}
P2PMUD.WorldGenerator.__index = P2PMUD.WorldGenerator

function P2PMUD.WorldGenerator:new(baseSeed)
    local self = setmetatable({}, P2PMUD.WorldGenerator)
    self.baseSeed = baseSeed or "mud-world-seed"
    self.biomes = P2PMUD.config.biomes
    self.monsterTypes = P2PMUD.config.monsterTypes
    self.itemTypes = P2PMUD.config.itemTypes
    return self
end

-- Псевдослучайный генератор на основе сида
function P2PMUD.WorldGenerator:makeRNG(seed)
    local s = seed or os.time()
    return function()
        s = (s * 9301 + 49297) % 233280
        return s / 233280
    end
end

-- Получение RNG для конкретных координат
function P2PMUD.WorldGenerator:getRNG(x, y)
    local seed = self.baseSeed .. "-" .. tostring(x) .. "-" .. tostring(y)
    return self:makeRNG(self:stringToNumber(seed))
end

-- Конвертация строки в число для сида
function P2PMUD.WorldGenerator:stringToNumber(str)
    local num = 0
    for i = 1, #str do
        num = num + str:byte(i) * i
    end
    return num
end

-- Генерация локации по координатам
function P2PMUD.WorldGenerator:generateLocation(x, y)
    local rng = self:getRNG(x, y)
    
    local biomeIndex = math.floor(rng() * #self.biomes) + 1
    local biome = self.biomes[biomeIndex]
    local hasMonster = rng() > 0.6
    local hasItem = rng() > 0.7
    
    local description = self:generateDescription(biome, rng)
    local exits = self:generateExits(x, y, rng)
    local monster = nil
    local item = nil
    
    if hasMonster then
        local monsterIndex = math.floor(rng() * #self.monsterTypes) + 1
        local template = self.monsterTypes[monsterIndex]
        monster = {
            name = template.name,
            health = template.health,
            maxHealth = template.health,
            damage = template.damage,
            xp = template.xp,
            id = "monster-" .. x .. "-" .. y .. "-" .. os.time()
        }
    end
    
    if hasItem then
        local itemIndex = math.floor(rng() * #self.itemTypes) + 1
        local template = self.itemTypes[itemIndex]
        item = {
            name = template.name,
            type = template.type,
            value = template.value,
            damage = template.damage,
            defense = template.defense,
            heal = template.heal,
            id = "item-" .. x .. "-" .. y .. "-" .. os.time()
        }
    end
    
    return {
        x = x,
        y = y,
        biome = biome,
        description = description,
        exits = exits,
        monster = monster,
        item = item,
        visited = false
    }
end

-- Генерация описания по биому
function P2PMUD.WorldGenerator:generateDescription(biome, rng)
    local descriptions = {
        forest = {
            "Вы стоите в густом лесу. Высокие деревья окружают вас.",
            "Солнечный свет пробивается сквозь кроны. Птицы щебечут nearby.",
            "Древний лес со мхом на камнях."
        },
        mountain = {
            "Вы на каменистой горной тропе. Воздух разрежен.",
            "Крутые скалы возвышаются по сторонам. Орлы кружат выше.",
            "Вход в горную пещеру виднеется вдали."
        },
        desert = {
            "Бесконечные песчаные дюны тянутся к горизонту. Жара дрожит.",
            "Оазис виднеется вдали. Пальмы дают тень.",
            "Древние руины наполовину засыпаны песком."
        },
        swamp = {
            "Мутная вода окружает вас. Лягушки квакают вдали.",
            "Искривленные деревья поднимаются из болота. Туман висит низко.",
            "Вы слышите всплески в темных водах nearby."
        },
        plains = {
            "Холмистые луга простираются во всех направлениях.",
            "Полевые цветы усеивают луг. Легкий ветерок дует.",
            "Небольшой ручей течет через открытую равнину."
        },
        tundra = {
            "Замерзшая пустошь простирается перед вами. Холодный ветер кусает.",
            "Ледяные образования сверкают в бледном солнечном свете.",
            "Снег покрывает все. Следы отмечают землю."
        }
    }
    
    local biomeDesc = descriptions[biome] or descriptions.plains
    local index = math.floor(rng() * #biomeDesc) + 1
    return biomeDesc[index]
end

-- Генерация выходов из локации
function P2PMUD.WorldGenerator:generateExits(x, y, rng)
    local exits = {}
    
    -- Всегда разрешаем движение по кардинальным направлениям
    exits.north = { x = x, y = y + 1 }
    exits.south = { x = x, y = y - 1 }
    exits.east = { x = x + 1, y = y }
    exits.west = { x = x - 1, y = y }
    
    -- Иногда добавляем диагональные выходы
    if rng() > 0.8 then
        exits.northeast = { x = x + 1, y = y + 1 }
    end
    if rng() > 0.8 then
        exits.northwest = { x = x - 1, y = y + 1 }
    end
    if rng() > 0.8 then
        exits.southeast = { x = x + 1, y = y - 1 }
    end
    if rng() > 0.8 then
        exits.southwest = { x = x - 1, y = y - 1 }
    end
    
    return exits
end

-- Генерация стартовой локации для игрока
function P2PMUD.WorldGenerator:generateStartingLocation(seed)
    local rng = self:makeRNG(self:stringToNumber(seed or "default"))
    local x = math.floor(rng() * 10) - 5  -- от -5 до 5
    local y = math.floor(rng() * 10) - 5
    
    local location = self:generateLocation(x, y)
    location.monster = nil  -- Безопасная стартовая локация
    location.description = "Вы прибываете в " .. location.biome .. ". Это кажется хорошим местом для начала приключения."
    
    return location
end

-- ============================================
-- МЕНЕДЖЕР СОСТОЯНИЯ (CRDT-подобный)
-- ============================================
P2PMUD.StateManager = {}
P2PMUD.StateManager.__index = P2PMUD.StateManager

function P2PMUD.StateManager:new(playerId)
    local self = setmetatable({}, P2PMUD.StateManager)
    self.playerId = playerId
    self.state = {
        players = {},
        locations = {},
        events = {}
    }
    return self
end

-- Инициализация состояния игрока
function P2PMUD.StateManager:initializePlayer(name, x, y)
    self.state.players[self.playerId] = {
        name = name,
        x = x,
        y = y,
        health = 100,
        maxHealth = 100,
        inventory = {},
        gold = 0,
        xp = 0,
        level = 1,
        equipment = {
            weapon = nil,
            armor = nil
        },
        lastAction = os.time()
    }
    return self.state
end

-- Перемещение игрока
function P2PMUD.StateManager:movePlayer(newX, newY)
    local player = self.state.players[self.playerId]
    if player then
        local oldX, oldY = player.x, player.y
        player.x = newX
        player.y = newY
        player.lastAction = os.time()
        
        table.insert(self.state.events, {
            type = "move",
            playerId = self.playerId,
            from = { x = oldX, y = oldY },
            to = { x = newX, y = newY },
            timestamp = os.time()
        })
    end
    return self.state
end

-- Подбор предмета
function P2PMUD.StateManager:pickupItem(item)
    local player = self.state.players[self.playerId]
    if player and item then
        table.insert(player.inventory, item)
        player.lastAction = os.time()
        
        table.insert(self.state.events, {
            type = "pickup",
            playerId = self.playerId,
            item = item,
            timestamp = os.time()
        })
    end
    return self.state
end

-- Выбрасывание предмета
function P2PMUD.StateManager:dropItem(itemId)
    local player = self.state.players[self.playerId]
    if player then
        for i, item in ipairs(player.inventory) do
            if item.id == itemId then
                table.remove(player.inventory, i)
                player.lastAction = os.time()
                
                table.insert(self.state.events, {
                    type = "drop",
                    playerId = self.playerId,
                    item = item,
                    timestamp = os.time()
                })
                break
            end
        end
    end
    return self.state
end

-- Атака монстра
function P2PMUD.StateManager:attackMonster(monsterId, damage)
    local player = self.state.players[self.playerId]
    if player then
        player.lastAction = os.time()
        
        table.insert(self.state.events, {
            type = "attack",
            playerId = self.playerId,
            target = monsterId,
            damage = damage,
            timestamp = os.time()
        })
    end
    return self.state
end

-- Получение урона
function P2PMUD.StateManager:takeDamage(amount)
    local player = self.state.players[self.playerId]
    if player then
        player.health = math.max(0, player.health - amount)
        player.lastAction = os.time()
        
        table.insert(self.state.events, {
            type = "damage",
            playerId = self.playerId,
            amount = amount,
            timestamp = os.time()
        })
    end
    return self.state
end

-- Лечение
function P2PMUD.StateManager:heal(amount)
    local player = self.state.players[self.playerId]
    if player then
        player.health = math.min(player.maxHealth, player.health + amount)
        player.lastAction = os.time()
    end
    return self.state
end

-- Получение опыта
function P2PMUD.StateManager:gainXP(xp)
    local player = self.state.players[self.playerId]
    if player then
        player.xp = player.xp + xp
        
        -- Простая система уровней
        local xpNeeded = player.level * 100
        if player.xp >= xpNeeded then
            player.level = player.level + 1
            player.xp = player.xp - xpNeeded
            player.maxHealth = player.maxHealth + 10
            player.health = player.maxHealth
        end
        
        player.lastAction = os.time()
    end
    return self.state
end

-- Получение состояния игрока
function P2PMUD.StateManager:getPlayer()
    return self.state.players[self.playerId]
end

-- Сериализация состояния для передачи
function P2PMUD.StateManager:serialize()
    return json.encode(self.state)
end

-- Десериализация состояния
function P2PMUD.StateManager:deserialize(jsonStr)
    local success, result = pcall(json.decode, jsonStr)
    if success then
        self.state = result
        return true
    end
    return false
end

-- ============================================
-- МЕНЕДЖЕР P2P СЕТИ (симуляция для MUDlet)
-- ============================================
P2PMUD.NetworkManager = {}
P2PMUD.NetworkManager.__index = P2PMUD.NetworkManager

function P2PMUD.NetworkManager:new(options)
    local self = setmetatable({}, P2PMUD.NetworkManager)
    self.peers = {}
    self.messageHandlers = {}
    self.peerHandlers = {}
    self.isConnected = false
    self.peerId = "player-" .. os.time()
    options = options or {}
    self.bootstrapNodes = options.bootstrapNodes or {}
    return self
end

-- Старт сети (симуляция)
function P2PMUD.NetworkManager:start()
    echo("[P2P] Сеть запущена (симуляция)\n")
    echo("[P2P] Peer ID: " .. self.peerId .. "\n")
    self.isConnected = true
    
    -- Симуляция подключения к бутстрап нодам
    for _, node in ipairs(self.bootstrapNodes) do
        echo("[P2P] Попытка подключения к: " .. node .. "\n")
        -- В реальной реализации здесь было бы подключение через WebSocket/TCP
    end
    
    return true
end

-- Отправка сообщения
function P2PMUD.NetworkManager:broadcast(data)
    if not self.isConnected then
        error("Node not initialized")
    end
    
    local message = {
        sender = self.peerId,
        timestamp = os.time(),
        data = data
    }
    
    -- В реальной реализации отправка через WebSocket или TCP
    -- Для симуляции просто логируем
    echo("[P2P] Broadcast: " .. (data.type or "unknown") .. "\n")
    
    return message
end

-- Отправка обновления состояния
function P2PMUD.NetworkManager:sendStateUpdate(stateJson)
    return self:broadcast({
        type = "state-update",
        state = stateJson
    })
end

-- Запрос состояния
function P2PMUD.NetworkManager:requestState()
    return self:broadcast({
        type = "state-request"
    })
end

-- Регистрация обработчика сообщений
function P2PMUD.NetworkManager:onMessage(handler)
    table.insert(self.messageHandlers, handler)
end

-- Регистрация обработчика событий пира
function P2PMUD.NetworkManager:onPeerEvent(handler)
    table.insert(self.peerHandlers, handler)
end

-- Получение количества пиров
function P2PMUD.NetworkManager:getPeerCount()
    return #self.peers
end

-- Остановка сети
function P2PMUD.NetworkManager:stop()
    self.isConnected = false
    echo("[P2P] Сеть остановлена\n")
end

-- ============================================
-- ИГРОВОЙ КЛИЕНТ
-- ============================================
P2PMUD.GameClient = {}
P2PMUD.GameClient.__index = P2PMUD.GameClient

function P2PMUD.GameClient:new()
    local self = setmetatable({}, P2PMUD.GameClient)
    self.crypto = P2PMUD.CryptoManager:new()
    self.worldGen = P2PMUD.WorldGenerator:new(P2PMUD.config.worldSeed)
    self.network = P2PMUD.NetworkManager:new()
    self.crdt = nil
    self.currentLocation = nil
    self.isRunning = false
    return self
end

-- Инициализация клиента
function P2PMUD.GameClient:initialize()
    echo("\n=== P2P MUD Клиент ===\n\n")
    
    -- Генерация ключей
    local keyPair = self.crypto:generateKeyPair()
    echo("Сгенерирована новая идентичность игрока\n")
    echo("Публичный ключ (ID): " .. string.sub(keyPair.publicKey, 1, 20) .. "...\n\n")
    
    -- Инициализация CRDT
    self.crdt = P2PMUD.StateManager:new(keyPair.publicKey)
    
    -- Старт сети
    echo("Подключение к P2P сети...\n")
    self.network:start()
    
    -- Настройка обработчиков
    self.network:onMessage(function(msg) self:handleNetworkMessage(msg) end)
    self.network:onPeerEvent(function(event, peerId) self:handlePeerEvent(event, peerId) end)
    
    -- Запрос начального состояния
    self.network:requestState()
    
    -- Генерация стартовой локации
    local seed = self.crypto:deriveSeed()
    local startLoc = self.worldGen:generateStartingLocation(seed)
    self.currentLocation = startLoc
    
    -- Инициализация состояния игрока
    local playerName = "Player-" .. string.sub(keyPair.publicKey, 1, 8)
    self.crdt:initializePlayer(playerName, startLoc.x, startLoc.y)
    
    echo("\nДобро пожаловать в P2P MUD!\n")
    echo("Вы находите себя в " .. startLoc.biome .. ".\n")
    echo(startLoc.description .. "\n")
    echo('\nВведите "help" для доступных команд.\n\n')
    
    self:displayLocation()
    
    return true
end

-- Обработка сетевого сообщения
function P2PMUD.GameClient:handleNetworkMessage(message)
    local data = message.data
    if not data then return end
    
    if data.type == "state-update" then
        self:handleStateUpdate(data.state)
    elseif data.type == "state-request" then
        self:sendMyState()
    elseif data.type == "state-response" then
        self:handleStateUpdate(data.state)
    elseif data.type == "player-action" then
        self:handlePlayerAction(data)
    end
end

-- Обработка события пира
function P2PMUD.GameClient:handlePeerEvent(event, peerId)
    if event == "connect" then
        echo("\n[Пир подключился: " .. string.sub(peerId, 1, 10) .. "...]\n")
        self.network:requestState()
    elseif event == "disconnect" then
        echo("\n[Пир отключился: " .. string.sub(peerId, 1, 10) << "...]\n")
    end
end

-- Обработка обновления состояния
function P2PMUD.GameClient:handleStateUpdate(stateJson)
    local success = self.crdt:deserialize(stateJson)
    if success then
        echo("[Состояние мира обновлено от пира]\n")
    else
        echo("[Ошибка обновления состояния]\n")
    end
end

-- Отправка своего состояния
function P2PMUD.GameClient:sendMyState()
    local stateJson = self.crdt:serialize()
    self.network:sendStateUpdate(stateJson)
end

-- Обработка действия игрока
function P2PMUD.GameClient:handlePlayerAction(message)
    local action = message.data
    if action then
        echo("[Игрок " .. string.sub(action.playerId or "unknown", 1, 10) .. "... выполнил: " .. (action.action or "unknown") .. "]\n")
    end
end

-- Отображение локации
function P2PMUD.GameClient:displayLocation()
    local loc = self.currentLocation
    
    echo("\n" .. string.rep("=", 50) .. "\n")
    echo("Локация: [" .. loc.x .. ", " .. loc.y .. "] - " .. loc.biome .. "\n")
    echo(loc.description .. "\n")
    
    if loc.monster then
        echo("\n⚠️  " .. loc.monster.name .. " преграждает путь! (HP: " .. loc.monster.health .. "/" .. loc.monster.maxHealth .. ")\n")
    end
    
    if loc.item then
        echo("\n📦 Вы видите: " .. loc.item.name .. " (" .. loc.item.type .. ")\n")
    end
    
    local exitsStr = ""
    for dir, _ in pairs(loc.exits) do
        if exitsStr ~= "" then exitsStr = exitsStr .. ", " end
        exitsStr = exitsStr .. dir
    end
    echo("Выходы: " .. exitsStr .. "\n")
    echo(string.rep("=", 50) .. "\n\n")
end

-- Отображение статуса игрока
function P2PMUD.GameClient:displayStatus()
    local player = self.crdt:getPlayer()
    if not player then return end
    
    echo("\n--- Статус игрока ---\n")
    echo("Имя: " .. player.name .. "\n")
    echo("Уровень: " .. player.level .. " (XP: " .. player.xp .. ")\n")
    echo("Здоровье: " .. player.health .. "/" .. player.maxHealth .. "\n")
    echo("Золото: " .. player.gold .. "\n")
    echo("Позиция: [" .. player.x .. ", " .. player.y .. "]\n")
    
    if #player.inventory > 0 then
        local items = ""
        for _, item in ipairs(player.inventory) do
            if items ~= "" then items = items .. ", " end
            items = items .. item.name
        end
        echo("Инвентарь: " .. items .. "\n")
    else
        echo("Инвентарь: пуст\n")
    end
    echo("---------------------\n\n")
end

-- Обработка команды
function P2PMUD.GameClient:processCommand(input)
    local parts = {}
    for word in input:gmatch("%S+") do
        table.insert(parts, word:lower())
    end
    
    local cmd = parts[1] or ""
    local args = {}
    for i = 2, #parts do
        table.insert(args, parts[i])
    end
    
    if cmd == "help" then
        self:showHelp()
    elseif cmd == "look" or cmd == "l" then
        self:displayLocation()
    elseif cmd == "status" or cmd == "stat" or cmd == "s" then
        self:displayStatus()
    elseif cmd == "go" or cmd == "move" or cmd == "m" then
        self:move(args[1])
    elseif cmd == "north" or cmd == "n" then
        self:move("north")
    elseif cmd == "south" or cmd == "s" then
        self:move("south")
    elseif cmd == "east" or cmd == "e" then
        self:move("east")
    elseif cmd == "west" or cmd == "w" then
        self:move("west")
    elseif cmd == "take" or cmd == "get" then
        self:takeItem()
    elseif cmd == "drop" then
        self:dropItem(table.concat(args, " "))
    elseif cmd == "attack" or cmd == "kill" then
        self:attackMonster()
    elseif cmd == "use" then
        self:useItem(table.concat(args, " "))
    elseif cmd == "inventory" or cmd == "inv" or cmd == "i" then
        self:displayStatus()
    elseif cmd == "peers" then
        self:showPeers()
    elseif cmd == "quit" or cmd == "exit" then
        self:shutdown()
    else
        echo("Неизвестная команда. Введите \"help\" для доступных команд.\n")
    end
end

-- Перемещение
function P2PMUD.GameClient:move(direction)
    if not direction then
        local exitsStr = ""
        for dir, _ in pairs(self.currentLocation.exits) do
            if exitsStr ~= "" then exitsStr = exitsStr .. ", " end
            exitsStr = exitsStr .. dir
        end
        echo("Куда идти? Доступные выходы: " .. exitsStr .. "\n")
        return
    end
    
    local exit = self.currentLocation.exits[direction]
    if not exit then
        echo("Вы не можете пойти " .. direction .. " отсюда.\n")
        return
    end
    
    -- Проверка на монстра
    if self.currentLocation.monster then
        echo("Монстр " .. self.currentLocation.monster.name .. " преграждает путь! Атакуйте его сначала.\n")
        return
    end
    
    -- Перемещение
    local newX, newY = exit.x, exit.y
    self.crdt:movePlayer(newX, newY)
    self:sendMyState()
    
    -- Генерация новой локации
    self.currentLocation = self.worldGen:generateLocation(newX, newY)
    
    echo("Вы идете на " .. direction .. "...\n")
    self:displayLocation()
end

-- Подбор предмета
function P2PMUD.GameClient:takeItem()
    if not self.currentLocation.item then
        echo("Здесь нечего брать.\n")
        return
    end
    
    local item = self.currentLocation.item
    self.crdt:pickupItem(item)
    self:sendMyState()
    
    self.currentLocation.item = nil
    
    echo("Вы подобрали " .. item.name .. ".\n")
end

-- Выбрасывание предмета
function P2PMUD.GameClient:dropItem(itemName)
    if not itemName or itemName == "" then
        echo("Что выбросить?\n")
        return
    end
    
    local player = self.crdt:getPlayer()
    local item = nil
    local itemIndex = nil
    
    for i, invItem in ipairs(player.inventory) do
        if string.find(invItem.name:lower(), itemName:lower()) then
            item = invItem
            itemIndex = i
            break
        end
    end
    
    if not item then
        echo("У вас нет этого предмета.\n")
        return
    end
    
    if self.currentLocation.item then
        echo("Здесь уже есть предмет.\n")
        return
    end
    
    self.crdt:dropItem(item.id)
    self:sendMyState()
    
    table.remove(player.inventory, itemIndex)
    self.currentLocation.item = item
    
    echo("Вы выбросили " .. item.name .. ".\n")
end

-- Атака монстра
function P2PMUD.GameClient:attackMonster()
    if not self.currentLocation.monster then
        echo("Здесь некого атаковать.\n")
        return
    end
    
    local monster = self.currentLocation.monster
    local player = self.crdt:getPlayer()
    
    -- Расчет урона
    local weaponDamage = player.equipment.weapon and player.equipment.weapon.damage or 2
    local damage = math.floor(math.random() * 5) + weaponDamage + player.level
    
    -- Запись атаки
    self.crdt:attackMonster(monster.id, damage)
    self:sendMyState()
    
    echo("Вы атакуете " .. monster.name .. " и наносите " .. damage .. " урона!\n")
    
    -- Обновление здоровья монстра
    monster.health = monster.health - damage
    
    if monster.health <= 0 then
        echo("Вы победили " .. monster.name .. "!\n")
        echo("Вы получили " .. monster.xp .. " XP.\n")
        
        self.crdt:gainXP(monster.xp)
        self:sendMyState()
        
        self.currentLocation.monster = nil
    else
        -- Контратака монстра
        local armorDefense = player.equipment.armor and player.equipment.armor.defense or 0
        local monsterDamage = math.max(0, monster.damage - armorDefense)
        
        self.crdt:takeDamage(monsterDamage)
        self:sendMyState()
        
        echo(monster.name .. " атакует в ответ и наносит " .. monsterDamage .. " урона!\n")
        
        if player.health <= 0 then
            echo("Вы были побеждены! Возрождение...\n")
            
            -- Возрождение
            local seed = self.crypto:deriveSeed()
            self.currentLocation = self.worldGen:generateStartingLocation(seed)
            self.crdt:heal(100)
            self:sendMyState()
            self:displayLocation()
        end
    end
end

-- Использование предмета
function P2PMUD.GameClient:useItem(itemName)
    if not itemName or itemName == "" then
        echo("Что использовать?\n")
        return
    end
    
    local player = self.crdt:getPlayer()
    local item = nil
    
    for _, invItem in ipairs(player.inventory) do
        if string.find(invItem.name:lower(), itemName:lower()) then
            item = invItem
            break
        end
    end
    
    if not item then
        echo("У вас нет этого предмета.\n")
        return
    end
    
    if item.type == "consumable" and item.heal then
        self.crdt:heal(item.heal)
        self:sendMyState()
        echo("Вы использовали " .. item.name .. " и восстановили " .. item.heal .. " HP.\n")
    elseif item.type == "weapon" then
        player.equipment.weapon = item
        echo("Вы экипировали " .. item.name .. ".\n")
    elseif item.type == "armor" then
        player.equipment.armor = item
        echo("Вы экипировали " .. item.name .. ".\n")
    else
        echo("Вы не можете использовать " .. item.name .. ".\n")
    end
end

-- Показать помощь
function P2PMUD.GameClient:showHelp()
    echo("\n--- Доступные команды ---\n")
    echo("Перемещение: north(n), south(s), east(e), west(w), go <направление>\n")
    echo("Действия: look(l), status(s), inventory(i)\n")
    echo("Предметы: take, drop <предмет>, use <предмет>\n")
    echo("Бой: attack\n")
    echo("Сеть: peers\n")
    echo("Система: help, quit\n")
    echo("-------------------------\n\n")
end

-- Показать пиров
function P2PMUD.GameClient:showPeers()
    local count = self.network:getPeerCount()
    echo("\nПодключенные пиры: " .. count .. "\n")
    
    if count > 0 then
        for i, peer in ipairs(self.network.peers) do
            echo("  " .. i .. ". " .. string.sub(peer, 1, 20) .. "...\n")
        end
    end
    echo("\n")
end

-- Завершение работы
function P2PMUD.GameClient:shutdown()
    echo("\nСохранение состояния и отключение...\n")
    self.isRunning = false
    
    self:sendMyState()
    self.network:stop()
    
    echo("До свидания!\n")
end

-- ============================================
-- ИНТЕГРАЦИЯ С MUDLET
-- ============================================

-- Глобальный экземпляр клиента
p2pmud_client = nil

-- Функция запуска (вызывать из MUDlet)
function startP2PMUD()
    if p2pmud_client then
        echo("P2P MUD уже запущен!\n")
        return
    end
    
    p2pmud_client = P2PMUD.GameClient:new()
    p2pmud_client:initialize()
    p2pmud_client.isRunning = true
    
    echo("P2P MUD запущен! Введите команды в чат.\n")
end

-- Обработчик команд из чата MUDlet
function p2pmud_command(command)
    if not p2pmud_client or not p2pmud_client.isRunning then
        return false
    end
    
    p2pmud_client:processCommand(command)
    return true  -- Команда обработана
end

-- Пример триггера для MUDlet (добавить в триггеры)
-- Паттерн: ^(.+)$
-- Скрипт: if p2pmud_command(matches[1]) then deleteLine() end

echo("P2P MUD Lua скрипт загружен!\n")
echo("Для запуска введите: startP2PMUD()\n")
echo("Или создайте триггер в MUDlet для обработки команд.\n")

return P2PMUD
