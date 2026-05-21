import com.google.gson.Gson;
import java.io.FileReader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        String jsonPath = "config/config.json";
        
        try {
            String filePath = args[0];
            String studentCode = Files.readString(Path.of(filePath));

            FileReader reader = new FileReader(jsonPath);
            Gson gson = new Gson();
            Config config = gson.fromJson(reader, Config.class);

            CodeAnalyzer analyzer = new CodeAnalyzer(config);
            List<String> errors = analyzer.analyze(studentCode);

            if (errors.isEmpty()) {
                System.out.println("SUCCESSFUL_VALIDATION");
            } else {
                for (String error : errors) {
                    System.out.println(error);
                }
            }
            reader.close();
        } catch (Exception e) {
            System.out.println("Ocurrió un error");
            e.printStackTrace();
        }
    }
}