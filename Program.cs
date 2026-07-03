using System;
using System.Collections.Generic;
using System.Threading;

namespace BrickCarRace
{
    class Program
    {
        const int ScreenWidth = 15;
        const int ScreenHeight = 20;
        const int RoadLeft = 2;
        
        static int playerLane = 0; // 0: Esquerda, 1: Direita
        static int score = 0;
        static int highScore = 0;
        static int speedLevel = 1;
        static int speedMs = 150;
        static int lives = 3;
        
        static List<Enemy> enemies = new List<Enemy>();
        static Random random = new Random();
        static bool gameOver = false;
        static int tickCount = 0;
        static bool boostActive = false;

        // Estrutura para os temas das cidades
        struct CityTheme
        {
            public string Name;
            public ConsoleColor PlayerColor;
            public ConsoleColor EnemyColor;
            public ConsoleColor WallColor;
            public ConsoleColor UiColor;
            public string Description;
        }

        static CityTheme[] cities = new CityTheme[]
        {
            new CityTheme { 
                Name = "São Paulo", 
                PlayerColor = ConsoleColor.White, 
                EnemyColor = ConsoleColor.DarkYellow, 
                WallColor = ConsoleColor.Gray, 
                UiColor = ConsoleColor.Gray,
                Description = "Selva de Pedra (Asfalto Cinza e Trânsito Amarelado)"
            },
            new CityTheme { 
                Name = "Nova York", 
                PlayerColor = ConsoleColor.Cyan, 
                EnemyColor = ConsoleColor.Yellow, 
                WallColor = ConsoleColor.DarkCyan, 
                UiColor = ConsoleColor.Yellow,
                Description = "Táxis Amarelos pelas Avenidas de Manhattan"
            },
            new CityTheme { 
                Name = "Miami", 
                PlayerColor = ConsoleColor.Magenta, 
                EnemyColor = ConsoleColor.Cyan, 
                WallColor = ConsoleColor.DarkMagenta, 
                UiColor = ConsoleColor.Magenta,
                Description = "Retro Sunset (Neon Rosa e Ciano Synthwave)"
            },
            new CityTheme { 
                Name = "Tóquio", 
                PlayerColor = ConsoleColor.Red, 
                EnemyColor = ConsoleColor.DarkBlue, 
                WallColor = ConsoleColor.DarkRed, 
                UiColor = ConsoleColor.Red,
                Description = "Velozes e Furiosos (Carros Esportivos sob Luzes de Neon)"
            }
        };

        static int selectedCityIndex = 0;

        class Enemy
        {
            public int Lane { get; set; }
            public int Y { get; set; }
            public bool Passed { get; set; }
        }

        static void Main(string[] args)
        {
            Console.CursorVisible = false;
            Console.Clear();
            ShowStartScreen();

            bool jogarNovamente = true;
            while (jogarNovamente)
            {
                // Seleção de cidades antes de cada corrida
                selectedCityIndex = ChooseCityScreen();
                ResetGame();

                while (!gameOver)
                {
                    while (Console.KeyAvailable)
                    {
                        var key = Console.ReadKey(true).Key;
                        if (key == ConsoleKey.LeftArrow || key == ConsoleKey.A)
                        {
                            if (playerLane > 0) playerLane--;
                        }
                        else if (key == ConsoleKey.RightArrow || key == ConsoleKey.D)
                        {
                            if (playerLane < 1) playerLane++;
                        }
                        else if (key == ConsoleKey.Spacebar)
                        {
                            boostActive = !boostActive;
                        }
                        else if (key == ConsoleKey.Escape)
                        {
                            gameOver = true;
                            jogarNovamente = false;
                        }
                    }

                    UpdateGame();
                    DrawScreen();

                    int delay = boostActive ? Math.Max(30, speedMs / 2) : speedMs;
                    Thread.Sleep(delay);
                }

                if (jogarNovamente)
                {
                    jogarNovamente = ShowGameOverScreen();
                }
            }

            Console.Clear();
            Console.WriteLine("Obrigado por jogar Brick Racer Retro!");
        }

        static void ResetGame()
        {
            playerLane = 0;
            if (score > highScore) highScore = score;
            score = 0;
            speedLevel = 1;
            speedMs = 150;
            lives = 3;
            enemies.Clear();
            gameOver = false;
            tickCount = 0;
            boostActive = false;
        }

        static int GetLaneCol(int lane)
        {
            return lane == 0 ? 5 : 9;
        }

        static void UpdateGame()
        {
            tickCount++;

            for (int i = enemies.Count - 1; i >= 0; i--)
            {
                enemies[i].Y++;

                if (!enemies[i].Passed && enemies[i].Y > 16)
                {
                    enemies[i].Passed = true;
                    score += boostActive ? 15 : 10;

                    if (score % 80 == 0)
                    {
                        speedLevel = Math.Min(10, speedLevel + 1);
                        speedMs = 150 - (speedLevel * 10);
                    }
                }

                if (enemies[i].Y >= ScreenHeight)
                {
                    enemies.RemoveAt(i);
                }
            }

            if (CheckCollision())
            {
                lives--;
                enemies.Clear();
                if (lives <= 0)
                {
                    gameOver = true;
                    return;
                }
                tickCount = -4; // Delay de recuperação
            }

            int spawnDistance = Math.Max(6, 10 - (speedLevel / 2));
            if (tickCount >= spawnDistance)
            {
                int lane = random.Next(0, 2);
                enemies.Add(new Enemy { Lane = lane, Y = -4, Passed = false });
                tickCount = 0;
            }
        }

        static bool CheckCollision()
        {
            int playerCol = GetLaneCol(playerLane);
            var playerCells = GetCarCells(playerCol, 16);

            foreach (var enemy in enemies)
            {
                int enemyCol = GetLaneCol(enemy.Lane);
                var enemyCells = GetCarCells(enemyCol, enemy.Y);

                foreach (var p in playerCells)
                {
                    foreach (var e in enemyCells)
                    {
                        if (p.x == e.x && p.y == e.y) return true;
                    }
                }
            }
            return false;
        }

        static List<(int x, int y)> GetCarCells(int centerCol, int topY)
        {
            var cells = new List<(int x, int y)>();
            if (topY >= 0 && topY < ScreenHeight) cells.Add((centerCol, topY));
            if (topY + 1 >= 0 && topY + 1 < ScreenHeight)
            {
                cells.Add((centerCol - 1, topY + 1));
                cells.Add((centerCol, topY + 1));
                cells.Add((centerCol + 1, topY + 1));
            }
            if (topY + 2 >= 0 && topY + 2 < ScreenHeight) cells.Add((centerCol, topY + 2));
            if (topY + 3 >= 0 && topY + 3 < ScreenHeight)
            {
                cells.Add((centerCol - 1, topY + 3));
                cells.Add((centerCol + 1, topY + 3));
            }
            return cells;
        }

        static void DrawScreen()
        {
            char[,] grid = new char[ScreenHeight, ScreenWidth];
            var currentTheme = cities[selectedCityIndex];

            for (int y = 0; y < ScreenHeight; y++)
            {
                for (int x = 0; x < ScreenWidth; x++) grid[y, x] = ' ';
            }

            int scrollOffset = Math.Max(0, tickCount) % 4;
            for (int y = 0; y < ScreenHeight; y++)
            {
                grid[y, RoadLeft] = '|';
                grid[y, RoadLeft + 10] = '|';
                
                if ((y + scrollOffset) % 4 < 2)
                {
                    grid[y, RoadLeft - 1] = '#';
                    grid[y, RoadLeft + 11] = '#';
                }
            }

            int pCol = GetLaneCol(playerLane);
            foreach (var cell in GetCarCells(pCol, 16))
            {
                grid[cell.y, cell.x] = 'O';
            }

            foreach (var enemy in enemies)
            {
                int eCol = GetLaneCol(enemy.Lane);
                foreach (var cell in GetCarCells(eCol, enemy.Y))
                {
                    grid[cell.y, cell.x] = 'X';
                }
            }

            Console.SetCursorPosition(0, 0);
            Console.ForegroundColor = currentTheme.UiColor;
            Console.WriteLine($"=== {currentTheme.Name.ToUpper()} DRIVER ===");
            Console.ResetColor();

            for (int y = 0; y < ScreenHeight; y++)
            {
                for (int x = 0; x < ScreenWidth; x++)
                {
                    char c = grid[y, x];
                    if (c == 'O')
                    {
                        Console.ForegroundColor = currentTheme.PlayerColor;
                        Console.Write('█');
                    }
                    else if (c == 'X')
                    {
                        Console.ForegroundColor = currentTheme.EnemyColor;
                        Console.Write('█');
                    }
                    else if (c == '#')
                    {
                        Console.ForegroundColor = currentTheme.WallColor;
                        Console.Write('▒');
                    }
                    else
                    {
                        Console.Write(c);
                    }
                }
                
                Console.ForegroundColor = ConsoleColor.White;
                if (y == 2) Console.Write($"   RECORD:   {Math.Max(highScore, score)}");
                if (y == 4) Console.Write($"   PONTOS:   {score}");
                if (y == 6) Console.Write($"   MARCHA:   {speedLevel}");
                if (y == 8) Console.Write($"   VIDAS:    {new string('♥', Math.Max(0, lives)).PadRight(3, ' ')}");
                if (y == 10) Console.Write($"   BOOST:    {(boostActive ? "LIGADO" : "DESL.")}");
                
                Console.WriteLine();
            }
            Console.ResetColor();
        }

        static void ShowStartScreen()
        {
            Console.WriteLine("=================================");
            Console.WriteLine("       BRICK RACER CONSOLE       ");
            Console.WriteLine("=================================");
            Console.WriteLine("\nControles:");
            Console.WriteLine(" - Use as setas Esquerda/Direita ou [A]/[D] para mover pelas 2 faixas.");
            Console.WriteLine(" - Pressione [Espaço] para ativar/desativar o Boost.");
            Console.WriteLine(" - Você tem 3 vidas.");
            Console.WriteLine("\nPressione qualquer tecla para ir à Seleção de Cidades...");
            Console.ReadKey(true);
            Console.Clear();
        }

        static int ChooseCityScreen()
        {
            int selection = 0;
            while (true)
            {
                Console.Clear();
                Console.ForegroundColor = ConsoleColor.Yellow;
                Console.WriteLine("=================================");
                Console.WriteLine("      SELECIONE UMA CIDADE       ");
                Console.WriteLine("=================================");
                Console.ResetColor();
                Console.WriteLine("\nEscolha para onde quer viajar:\n");

                for (int i = 0; i < cities.Length; i++)
                {
                    if (i == selection)
                    {
                        Console.ForegroundColor = cities[i].UiColor;
                        Console.WriteLine($" > [ {cities[i].Name.ToUpper()} ] - {cities[i].Description}");
                        Console.ResetColor();
                    }
                    else
                    {
                        Console.WriteLine($"   {cities[i].Name} ");
                    }
                }

                Console.WriteLine("\nUse as setas [↑] [↓] para navegar e [ENTER] para confirmar.");
                
                var key = Console.ReadKey(true).Key;
                if (key == ConsoleKey.UpArrow)
                {
                    selection = (selection - 1 + cities.Length) % cities.Length;
                }
                else if (key == ConsoleKey.DownArrow)
                {
                    selection = (selection + 1) % cities.Length;
                }
                else if (key == ConsoleKey.Enter)
                {
                    Console.Clear();
                    return selection;
                }
            }
        }

        static bool ShowGameOverScreen()
        {
            Console.Clear();
            Console.ForegroundColor = ConsoleColor.Red;
            Console.WriteLine("=================================");
            Console.WriteLine("            FIM DE JOGO          ");
            Console.WriteLine("=================================");
            Console.ResetColor();
            Console.WriteLine($"\nCidade: {cities[selectedCityIndex].Name}");
            Console.WriteLine($"Sua pontuação final: {score}");
            
            if (score >= highScore && score > 0)
            {
                Console.ForegroundColor = ConsoleColor.Green;
                Console.WriteLine("PARABÉNS! NOVO RECORDE!");
                Console.ResetColor();
            }
            else
            {
                Console.WriteLine($"Recorde Geral: {highScore}");
            }
            Console.WriteLine("\n[R] Reiniciar e Escolher Cidade");
            Console.WriteLine("[ESC] Sair do Jogo");

            while (true)
            {
                var key = Console.ReadKey(true).Key;
                if (key == ConsoleKey.R)
                {
                    return true;
                }
                else if (key == ConsoleKey.Escape)
                {
                    return false;
                }
            }
        }
    }
}

